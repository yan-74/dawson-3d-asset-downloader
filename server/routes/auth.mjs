import express from "express"

const router = express.Router()

router.post('/authme', async (req, res) => {
  
})

/**
 * Used to extract user id from jwt
 * Inspired by https://stackoverflow.com/questions/38552003/how-to-decode-jwt-token-without-using-a-library
 * @param {*} token 
 */
function decodeAutodeskToken(token){
  const parts = token.split('.')[1];
  const buffer = Buffer.from(parts, 'base64')
  return JSON.parse(buffer)
}