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

export default app;