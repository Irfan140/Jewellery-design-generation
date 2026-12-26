import { expect, test } from 'bun:test'
import { once } from 'node:events'
import express from 'express'
import { envSchema } from '../src/config/env'
import { allowFrontend } from '../src/middleware/origin.middleware'
import { errorHandler } from '../src/middleware/error.middleware'

test('credentialed CORS allows only configured origins and preserves native requests', async () => {
  const env = envSchema.parse({
    NODE_ENV: 'test',
    BETTER_AUTH_URL: 'https://api.example.test',
    FRONTEND_ORIGIN: 'https://studio.example.test',
    BETTER_AUTH_SECRET: crypto.randomUUID(),
    DATABASE_URL: 'postgresql://localhost/test',
    INFERENCE_URL: 'http://localhost:8000',
    INFERENCE_API_KEY: crypto.randomUUID(),
  })
  const app = express()
  app.use(allowFrontend(env))
  app.get('/', (_req, res) => res.sendStatus(200))
  app.use(errorHandler)
  const server = app.listen(0, '127.0.0.1')
  try {
    await once(server, 'listening')
    const address = server.address()
    if (!address || typeof address === 'string') throw new Error('Missing test port')
    const url = 'http://127.0.0.1:' + address.port
    for (const origin of [env.FRONTEND_ORIGIN, env.BETTER_AUTH_URL]) {
      const response = await fetch(url, { method: 'OPTIONS', headers: { origin } })
      expect(response.status).toBe(204)
      expect(response.headers.get('Access-Control-Allow-Origin')).toBe(origin)
      expect(response.headers.get('Access-Control-Allow-Credentials')).toBe('true')
      expect(response.headers.get('Vary')).toContain('Origin')
    }
    for (const origin of ['', 'null', env.FRONTEND_ORIGIN + '.invalid', 'https://other.test']) {
      const response = await fetch(url, { headers: { origin } })
      expect(response.status).toBe(403)
      expect(response.headers.has('Access-Control-Allow-Origin')).toBe(false)
      expect(response.headers.has('Access-Control-Allow-Credentials')).toBe(false)
    }
    const native = await fetch(url)
    expect(native.status).toBe(200)
    expect(native.headers.has('Access-Control-Allow-Origin')).toBe(false)
  } finally {
    server.close()
  }
})
