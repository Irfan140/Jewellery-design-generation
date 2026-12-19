import { readiness, inferenceProbe } from './src/services/readiness.service'
import { r2 } from './src/services/storage.service'
import { liveBudget } from './src/repositories/usage.repository'
import { createServer } from 'node:http'
import { PrismaPg } from '@prisma/adapter-pg'
import { PrismaClient } from './src/generated/prisma/client'
import { createApp } from './src/app'
import { createAuth } from './src/config/auth'
import { readEnv } from './src/config/env'
import { createLogger } from './src/config/logger'
import { designRepository } from './src/repositories/design.repository'
import { designService } from './src/services/design.service'
import { inferenceService } from './src/services/inference.service'

const env = readEnv()
const logger = createLogger(env)
const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: env.DATABASE_URL }) })
const auth = createAuth(db, env)
const store = r2(env)
const ready = readiness(
  {
    database: () => db.$queryRaw`SELECT 1`,
    inference: inferenceProbe(env),
    ...(store ? { storage: store.check } : {}),
  },
  (failed) => logger.error({ failed }, 'Dependency check failed'),
)
const designs = designService(
  designRepository(db),
  inferenceService(env),
  env.INFERENCE_MODE === 'live'
    ? liveBudget(db, env.LIVE_DAILY_LIMIT, env.LIVE_USER_DAILY_LIMIT)
    : undefined,
  store,
  (failed) =>
    logger.error({ failed }, failed ? 'R2 deletions deferred' : 'Image cleanup query failed'),
)
const app = createApp(env, logger, auth, designs, ready)
try {
  await db.$queryRaw`SELECT 1`
  await auth.$context
  const server = createServer(app)
  server.once('listening', () =>
    logger.info({ port: env.PORT, mode: env.INFERENCE_MODE }, 'Backend ready'),
  )
  server.on('error', (error: NodeJS.ErrnoException) => {
    logger.fatal({ code: error.code, message: error.message, port: env.PORT }, 'Listen failed')
    process.exit(1)
  })
  server.listen(env.PORT)
  const stopCleanup = designs.startCleanup()
  const stop = () => {
    stopCleanup()
    server.close(async () => {
      await db.$disconnect()
      process.exit(0)
    })
  }
  process.once('SIGINT', stop)
  process.once('SIGTERM', stop)
} catch {
  logger.fatal('Startup failed. Check PostgreSQL and auth configuration.')
  await db.$disconnect()
  process.exit(1)
}
