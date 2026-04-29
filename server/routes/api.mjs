import projectsRouter from './projects.mjs'
import versionsRouter from './versions.mjs'
import attachmentsRouter from './attachments.mjs'
import express from 'express'

// mini program for api middleware
const router = express.Router();

export default router;

//validates authorisation header
router.use((req, res, next) =>{
  // Allow direct browser navigation for downloads (pre-signed S3 URLs).
  if (req.method === 'GET' && req.path === '/v1/attachments/download') {
    return next();
  }

  if (!req.headers.authorization) {
    return res.sendStatus(401);
  }

  next();
})

router.use('/v1/projects', projectsRouter)
router.use('/v1/versions', versionsRouter)
router.use('/v1/attachments', attachmentsRouter)