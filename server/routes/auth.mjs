import express from "express"
import axios from "axios";
import crypto from "crypto"
import cookieParser from "cookie-parser"

const router = express.Router()
// get it from the .env file, otherwise cryptographically generate a HMAC_SECRET
const HMAC_SECRET = process.env.HMAC_SECRET || tokenGenerate()
const COOKIE_SECURE = process.env.COOKIE_SECURE === 'true'

// TODO: Switch to using mongodb or redis on some kind of local database 
const tempTokenObj = {}

function computeUsernameHash(username){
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
 * Used to generate random cryptographically secure hmac secret
 * Based on https://stackoverflow.com/questions/8855687/secure-random-token-in-node-js
 * @param {*} length 
 */
function tokenGenerate(length=64) {
    return Buffer.from(crypto.randomBytes(length)).toString('hex');
}

export default router;