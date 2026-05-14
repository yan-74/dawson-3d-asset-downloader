import express from 'express'
import router from './routes/api.mjs'

const app = express()

app.use(express.json())

// `./` instead of `../` because user are expected to run from root
app.use(express.static('./client/dist/'))

// routes to api
app.use('/api', router)

app.get('/', (req, res) => {
  res.send('Hello World')
})

app.listen(3000, () => {
  console.log('Server is running on http://localhost:3000')
})