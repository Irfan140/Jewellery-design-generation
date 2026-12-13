import type { RequestHandler } from 'express'
import { fromNodeHeaders } from 'better-auth/node'
import type { Auth } from '../config/auth'
import { ApiError } from '../lib/error'

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace -- Express exposes Locals via declaration merging.
  namespace Express {
    interface Locals {
      userId: string
    }
  }
}

export function requireUser(auth: Auth): RequestHandler {
  return async (req, res, next) => {
    const session = await auth.api.getSession({ headers: fromNodeHeaders(req.headers) })
    if (!session) throw new ApiError(401, 'AUTH_REQUIRED')
    res.locals.userId = session.user.id
    res.set('Cache-Control', 'private, no-store')
    next()
  }
}
