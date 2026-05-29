import projectsRouter from './projects.mjs'
import versionsRouter from './versions.mjs'
import attachmentsRouter from './attachments.mjs'
import authRouter from './auth.mjs'
import express from 'express'

/**
 * Express router for API v1 routes and auth middleware.
 * @type {import('express').Router}
 */
// mini program for api middleware
const router = express.Router();

export default router;

router.use('/v1/auth', authRouter)

/**
 * Validate authorization header for protected routes.
 * @param {import('express').Request} req
 * @param {import('express').Response} res
 * @param {import('express').NextFunction} next
 */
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