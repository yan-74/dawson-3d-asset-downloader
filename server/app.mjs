import express from 'express'
import projectsRouter from './routes/projects.mjs'
import versionsRouter from './routes/versions.mjs'
import attachmentsRouter from './routes/attachments.mjs'

const app = express()

app.use(express.json())

app.get('/', (req, res) => {
  res.send('Hello World')
})

app.use('/projects', projectsRouter)
app.use('/versions', versionsRouter)
app.use('/attachments', attachmentsRouter)

app.listen(3000, () => {
  console.log('Server is running on http://localhost:3000')
})