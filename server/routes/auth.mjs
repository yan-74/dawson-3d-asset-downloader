import express from "express"
import axios from "axios";


const router = express.Router()

router.post('/me', async (req, res) => {
  const username = req.body.username;
  const password = req.body.password;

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

    res.json(response.data.access_token)
  }catch(err){
    return res.status(400).json({error: 'Could not authenticate', message: err})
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