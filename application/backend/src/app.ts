import express from 'express'
import helmet from 'helmet'
import { toNodeHandler } from 'better-auth/node'
import type { Logger } from 'pino'
import type { Env } from './config/env'
import type { Auth } from './config/auth'
import type { DesignService } from './services/design.service'
import { requestLogger } from './config/logger'
import { designRoutes } from './routes/design.routes'
import { allowFrontend } from './middleware/origin.middleware'
import { errorHandler } from './middleware/error.middleware'

export function createApp(env: Env, logger: Logger, auth: Auth, designs: DesignService) {
  const app = express()
  app.disable('x-powered-by')
  app.use(requestLogger(logger))
  app.use(helmet({ strictTransportSecurity: env.NODE_ENV === 'production' }))
  app.use(allowFrontend(env))
  app.get('/health', (_req, res) => {
    res.json({ status: 'ok' })
  })
  // Better Auth reads the original request stream, before Express parses JSON.
  app.all(
    '/api/auth/*splat',
    (_req, res, next) => {
      res.set('Cache-Control', 'private, no-store')
      next()
    },
    toNodeHandler(auth),
  )
  app.use(express.json({ limit: '16kb' }))
  app.use('/api/designs', designRoutes(auth, designs))
  app.use((_req, res) => {
    res.status(404).json({ error: 'NOT_FOUND' })
  })
  app.use(errorHandler)
  return app
}
