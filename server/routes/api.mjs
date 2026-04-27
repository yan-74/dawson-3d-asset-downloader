import projectsRouter from './routes/projects.mjs'
import versionsRouter from './routes/versions.mjs'
import attachmentsRouter from './routes/attachments.mjs'
import express from 'express'

// mini program for api middleware
const router = express.Router();

export default router;

//validates authorisation header
router.use((req, res, next) =>{
  if(!req.headers.authorization){
    res.sendStatus(401)
  }
  next()
})

router.use('v1/projects', projectsRouter)
router.use('v1/versions', versionsRouter)
router.use('v1/attachments', attachmentsRouter)