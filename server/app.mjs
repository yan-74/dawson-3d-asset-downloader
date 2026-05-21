import express from 'express'
import router from './routes/api.mjs'
import compression from 'compression';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app = express()

app.use(express.json())

app.use(compression());

// `./` instead of `../` because user are expected to run from root
app.use(express.static(path.join(__dirname, '../client/dist/')))

// routes to api
app.use('/api', router)

app.get('/{*path}', (req, res) => {
  res.sendFile(path.join(__dirname, '../client/dist/index.html'))
})

export default app;