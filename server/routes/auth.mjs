import express from "express"
import axios from "axios";
import crypto from "crypto"
import cookieParser from "cookie-parser"

const router = express.Router()
// PLEASE SET THE SECRET IN THE ENV FILE
const HMAC_SECRET = process.env.HMAC_SECRET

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
    const response = await axios.post(
      "https://dawsonsite.shotgunstudio.com/api/v1.1/auth/access_token",
      {
        username: username,
        password: password,
        grant_type: "password",
      },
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
    return res.status(400).json({error: 'Could not authenticate', message: err})
  }
})

router.post('/refresh', async (req, res)=>{
  const uid = req.cookies.uid
  if(!uid){
    return res.status(400).json({error: 'Missing refresh token'})
  }
  try{
    const refreshToken = tempTokenObj['uid']
    if(!refreshToken){
      throw new Error("Could not find user refresh token")
    }
    const response = await axios.post(
      "https://dawsonsite.shotgunstudio.com/api/v1.1/auth/access_token",
      {
        "refresh_token": refreshToken,
        "grant_type":"refresh_token"
      },
      {
        'Content-Type': 'application/x-www-form-urlencoded',
        'Accept': 'application/json'
      }
    )
    tempTokenObj[uid] = response.data.refresh_token
    res.json({token: response.data.access_token})
  }catch(err){
    delete tempTokenObj[uid]
    return res.status(400).json({error: 'Could not refresh', message: err})
  }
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