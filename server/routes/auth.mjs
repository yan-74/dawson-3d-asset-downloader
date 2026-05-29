import express from "express"
import axios from "axios";
import crypto from "crypto"
import cookieParser from "cookie-parser"

/**
 * Express router for authentication endpoints.
 * @type {import('express').Router}
 */
const router = express.Router()
/**
 * HMAC secret for hashing user identifiers (env override supported).
 * @type {string}
 */
// get it from the .env file, otherwise cryptographically generate a HMAC_SECRET
const HMAC_SECRET = process.env.HMAC_SECRET || tokenGenerate()
/**
 * Whether cookies should be marked secure.
 * @type {boolean}
 */
const COOKIE_SECURE = process.env.COOKIE_SECURE === 'true'

/**
 * In-memory refresh token store keyed by username hash.
 * @type {Record<string, string>}
 */
// TODO: Switch to using mongodb or redis on some kind of local database 
const tempTokenObj = {}

/**
 * Compute a stable HMAC hash for a username.
 * @param {string} username
 * @returns {string}
 */
function computeUsernameHash(username){
  return crypto.createHmac('sha256', HMAC_SECRET)
    .update(username)
    .digest('hex');
}

router.use(cookieParser())

/**
 * POST /api/v1/auth/me
 * Authenticate user and return an access token.
 * @param {import('express').Request} req
 * @param {import('express').Response} res
 * @returns {Promise<void>}
 */
/**
 * @openapi
 * /v1/auth/me:
 *   post:
 *     summary: Authenticate user
 *     description: Authenticate with username/password and return an access token.
 *     tags:
 *       - Auth
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               username:
 *                 type: string
 *               password:
 *                 type: string
 *     responses:
 *       200:
 *         description: Access token
 *         content:
 *           application/json:
 *             schema:
 *               $ref: "#/components/schemas/AuthTokenResponse"
 *       400:
 *         description: Could not authenticate
 *         content:
 *           application/json:
 *             schema:
 *               $ref: "#/components/schemas/ErrorResponse"
 */
router.post('/me', async (req, res) => {
  const username = req.body.username;
  const password = req.body.password;
  if (!username || !password){
    return res.status(400).json({error: 'Missing username or password'})
  }
  try{
    const payload = new URLSearchParams({
      username,
      password,
      grant_type: "password",
    });

    const response = await axios.post(
      "https://dawsonsite.shotgunstudio.com/api/v1.1/auth/access_token",
      payload,
      {
        headers: {
          "Content-Type": "application/x-www-form-urlencoded",
          Accept: "application/json",
        },
      },
    )
    const usernameHash = computeUsernameHash(username);
    tempTokenObj[usernameHash] = response.data.refresh_token
    res.cookie("uid", usernameHash, {
      // remove after 24 hours
      expires: new Date(Date.now() + 1000 * 60 * 60 * 24),
      httpOnly: true,
      sameSite: "lax",
      secure: COOKIE_SECURE
    })
    res.json({token: response.data.access_token})
  }catch(err){
    return res.status(400).json({error: 'Could not authenticate', message: err})
  }
})

/**
 * GET /api/v1/auth/refresh
 * Exchange refresh token for a new access token.
 * @param {import('express').Request} req
 * @param {import('express').Response} res
 * @returns {Promise<void>}
 */
/**
 * @openapi
 * /v1/auth/refresh:
 *   get:
 *     summary: Refresh access token
 *     description: Return a new access token using a refresh cookie.
 *     tags:
 *       - Auth
 *     responses:
 *       200:
 *         description: Access token
 *         content:
 *           application/json:
 *             schema:
 *               $ref: "#/components/schemas/AuthTokenResponse"
 *       500:
 *         description: Refresh failed
 *         content:
 *           application/json:
 *             schema:
 *               $ref: "#/components/schemas/ErrorResponse"
 */
router.get('/refresh', async (req, res)=>{
  const uid = req.cookies.uid

  //if uid is not found, just return null token, frontend will handle it
  if(!uid){
    return res.json({token: null})
  }
  try{
    const refreshToken = tempTokenObj[uid]
    if(!refreshToken){
      return res.json({token: null})
    }
    const payload = new URLSearchParams({
      refresh_token: refreshToken,
      grant_type: "refresh_token",
    });

    const response = await axios.post(
      "https://dawsonsite.shotgunstudio.com/api/v1.1/auth/access_token",
      payload,
      { 
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
          'Accept': 'application/json'
        }
      }
    )
    tempTokenObj[uid] = response.data.refresh_token
    res.json({token: response.data.access_token})
  }catch(error){
    //if there's an error, assume that user credentials have expired
    delete tempTokenObj[uid]
    const status = error.response?.status ?? 500;
    return res.status(status).json({title: error.response?.statusText ?? 'Refresh failed'})
  }
})

// based on https://stackoverflow.com/questions/62246308/how-to-delete-web-application-cookies-in-react-js
/**
 * GET /api/v1/auth/logout
 * Clear auth cookie and log out the user.
 * @param {import('express').Request} req
 * @param {import('express').Response} res
 * @returns {Promise<void>}
 */
/**
 * @openapi
 * /v1/auth/logout:
 *   get:
 *     summary: Log out
 *     description: Clear auth cookie and log out the user.
 *     tags:
 *       - Auth
 *     responses:
 *       200:
 *         description: Logged out
 *         content:
 *           application/json:
 *             schema:
 *               $ref: "#/components/schemas/LogoutResponse"
 */
router.get('/logout', async (req, res)=>{
  res.cookie("uid", null, {
    // immediately expire uid
    expires: new Date(1),
    httpOnly: true,
    sameSite: "lax",
    secure: COOKIE_SECURE
  })
  res.status(200)
    .json({ success: true, message: 'User logged out successfully' })
})

/**
 * Used to generate random cryptographically secure HMAC secret.
 * Based on https://stackoverflow.com/questions/8855687/secure-random-token-in-node-js
 * @param {number} length
 * @returns {string}
 */
function tokenGenerate(length=64) {
    return Buffer.from(crypto.randomBytes(length)).toString('hex');
}

export default router;