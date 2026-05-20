import express from "express"
import axios from "axios";
import crypto from "crypto"
import cookieParser from "cookie-parser"

const router = express.Router()

function normalizeAxiosError(err) {
  const isAxiosError = Boolean(err?.isAxiosError);
  const status = isAxiosError ? (err?.response?.status ?? 502) : 500;
  const data = isAxiosError ? (err?.response?.data ?? null) : null;
  const message = err?.message ?? "Request failed";
  return { status, data, message };
}

// TODO: Switch to using mongodb or redis on some kind of local database 
const tempTokenObj = {}

function computeUsernameHash(username){
  // PLEASE SET THE SECRET IN THE ENV FILE
  const HMAC_SECRET = process.env.HMAC_SECRET
  if (!HMAC_SECRET) {
    throw new Error("HMAC_SECRET is not set. Put it in a .env next to the executable (or set it as an OS env var).");
  }
  return crypto.createHmac('sha256', HMAC_SECRET)
    .update(username)
    .digest('hex');
}

router.use(cookieParser())

router.post('/me', async (req, res) => {
  const username = req.body.username;
  const password = req.body.password;
  if (!username || !password){
    return res.status(400).json({error: 'Missing username or password'})
  }
  try{
    const form = new URLSearchParams({
      username,
      password,
      grant_type: "password",
    });

    const response = await axios.post(
      "https://dawsonsite.shotgunstudio.com/api/v1.1/auth/access_token",
      form,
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
      httpOnly: true
    })
    res.json({token: response.data.access_token})
  }catch(err){
    const { status, data, message } = normalizeAxiosError(err);
    return res.status(status).json({ error: 'Could not authenticate', message, details: data })
  }
})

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

    const form = new URLSearchParams({
      refresh_token: refreshToken,
      grant_type: "refresh_token",
    });

    const response = await axios.post(
      "https://dawsonsite.shotgunstudio.com/api/v1.1/auth/access_token",
      form,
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
    const { status, data, message } = normalizeAxiosError(error);
    return res.status(status).json({ error: 'Could not refresh token', message, details: data })
  }
})

// based on https://stackoverflow.com/questions/62246308/how-to-delete-web-application-cookies-in-react-js
router.get('/logout', async (req, res)=>{
  res.cookie("uid", null, {
    // immediately expire uid
    expires: new Date(1),
    httpOnly: true
  })
  res.status(200)
    .json({ success: true, message: 'User logged out successfully' })
})

/**
 * Used to extract user id from jwt
 * Inspired by https://stackoverflow.com/questions/38552003/how-to-decode-jwt-token-without-using-a-library
 * Temporarily commented out
 * @param {*} token 
 */
// function decodeAutodeskToken(token){
//   const parts = token.split('.')[1];
//   const buffer = Buffer.from(parts, 'base64')
//   return JSON.parse(buffer)
// }

export default router;