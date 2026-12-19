import { PrismaPg } from '@prisma/adapter-pg'
import { PrismaClient } from './src/generated/prisma/client'
import { readEnv } from './src/config/env'
import { designRepository } from './src/repositories/design.repository'
import { cleanup, migrateNext, r2 } from './src/services/storage.service'

const env = readEnv()
const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: env.DATABASE_URL }) })
const repo = designRepository(db)
try {
  const action = process.argv[2] ?? 'status'
  if (action === 'status') console.log('Designs in PostgreSQL:', await repo.countLocal())
  else {
    const store = r2(env)
    if (!store) throw Error('Enable R2 before moving images')
    if (action === 'migrate') {
      let count = 0
      while (await migrateNext(repo, store)) console.log('Verified and processed:', ++count)
    } else if (action === 'cleanup') {
      while (await cleanup(repo, store)) console.log('Processed deletion batch')
    } else throw Error('Expected status, migrate or cleanup')
  }
} catch {
  console.error(
    'Image maintenance failed. Check database migrations and R2 configuration before retrying.',
  )
  process.exitCode = 1
} finally {
  await db.$disconnect()
}
