import { Router } from 'express'
import { rateLimit } from 'express-rate-limit'
import type { Auth } from '../config/auth'
import { requireUser } from '../middleware/auth.middleware'
import { designController } from '../controllers/design.controller'
import type { DesignService } from '../services/design.service'

export function designRoutes(auth: Auth, service: DesignService) {
  const router = Router()
  const controller = designController(service)
  const limit = rateLimit({
    windowMs: 60_000,
    limit: 5,
    keyGenerator: (_req, res) => res.locals.userId,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    message: { error: 'GENERATION_LIMIT' },
  })
  router.use(requireUser(auth))
  router.post('/', limit, controller.create)
  router.get('/', controller.list)
  router.get('/:id', controller.get)
  router.get('/:id/image', controller.image)
  router.patch('/:id', controller.favorite)
  router.delete('/:id', controller.remove)
  return router
}
