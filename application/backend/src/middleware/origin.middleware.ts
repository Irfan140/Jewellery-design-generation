import type { RequestHandler } from 'express'
import type { Env } from '../config/env'
import { ApiError } from '../lib/error'

export function allowFrontend(env: Env): RequestHandler {
  return (req, res, next) => {
    const origin = req.get('origin')
    res.vary('Origin')
    if (origin) {
      if (origin !== env.FRONTEND_ORIGIN && origin !== env.BETTER_AUTH_URL)
        throw new ApiError(403, 'ORIGIN_DENIED')
      res.set({
        'Access-Control-Allow-Origin': origin,
        'Access-Control-Allow-Credentials': 'true',
        'Access-Control-Allow-Headers': 'Content-Type',
        'Access-Control-Allow-Methods': 'GET, POST, PATCH, DELETE, OPTIONS',
      })
    }
    if (req.method === 'OPTIONS') {
      res.sendStatus(204)
      return
    }
    next()
  }
}
