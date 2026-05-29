import express from 'express'
import router from './routes/api.mjs'
import compression from 'compression';
import path from 'path';
import { fileURLToPath } from 'url';
import swaggerUi from 'swagger-ui-express';
import swaggerSpec from './swagger.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app = express()

app.use(express.json())

app.use(compression());

// `./` instead of `../` because user are expected to run from root
app.use(express.static(path.join(__dirname, '../client/dist/')))

// swagger docs
// https://medium.com/@sagiweizmann/express-to-impress-documenting-apis-with-swagger-3744e95c1870
app.get('/api/docs.json', (req, res) => {
  res.setHeader('Content-Type', 'application/json');
  res.send(swaggerSpec);
});
app.use('/api/docs', swaggerUi.serve, swaggerUi.setup(swaggerSpec));

// routes to api
app.use('/api', router)

// Fallback to SPA entry point for client-side routing.
app.get('/{*path}', (req, res) => {
  res.sendFile(path.join(__dirname, '../client/dist/index.html'))
})

export default app;