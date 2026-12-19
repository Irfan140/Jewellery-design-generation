import pino from 'pino'
import { pinoHttp } from 'pino-http'
import type { Env } from './env'

export function createLogger(env: Env) {
  return pino({
    level: env.LOG_LEVEL,
    base: { service: 'ringfir-backend' },
    redact: {
      paths: ['password', 'token', 'secret', 'req.headers', 'req.body', 'res.headers'],
      remove: true,
    },
  })
}

export function requestLogger(logger: pino.Logger) {
  return pinoHttp({
    logger,
    genReqId: (_req, res) => {
      const id = crypto.randomUUID()
      res.setHeader('X-Request-Id', id)
      return id
    },
    customLogLevel: (_req, res, err) =>
      err || res.statusCode >= 500 ? 'error' : res.statusCode === 429 ? 'warn' : 'info',
    wrapSerializers: false,
    serializers: {
      req: (req) => ({ id: req.id, method: req.method, path: req.url?.split('?')[0] }),
      res: (res) => ({ statusCode: res.statusCode }),
      err: (err) => ({ type: err.name }),
    },
  })
}
