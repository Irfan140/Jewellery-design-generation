import type { ErrorRequestHandler } from 'express'
import { ZodError } from 'zod'
import { ApiError } from '../lib/error'

export const errorHandler: ErrorRequestHandler = (err: unknown, req, res, next) => {
  if (res.headersSent) {
    next(err)
    return
  }
  if (err instanceof ZodError) {
    res.status(400).json({
      error: 'VALIDATION_ERROR',
      issues: err.issues.map(({ path, message }) => ({ path, message })),
    })
    return
  }
  if (err instanceof ApiError) {
    if (err.status >= 500) req.log.error({ code: err.code }, 'Service failure')
    res.status(err.status).json({ error: err.code })
    return
  }
  if (
    err &&
    typeof err === 'object' &&
    'status' in err &&
    typeof err.status === 'number' &&
    err.status >= 400 &&
    err.status < 500
  ) {
    res.status(err.status).json({ error: 'INVALID_REQUEST' })
    return
  }
  req.log.error({ type: err instanceof Error ? err.name : 'unknown' }, 'Request failed')
  res.status(500).json({ error: 'INTERNAL_ERROR' })
}
