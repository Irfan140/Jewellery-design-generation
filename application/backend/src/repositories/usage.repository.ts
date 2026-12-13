import type { PrismaClient } from '../generated/prisma/client'
import { ApiError } from '../lib/error'

// All server instances sharing this database reserve against the same UTC day.
// Count failed calls too, since a timed-out GPU job may have already incurred cost.
export function liveBudget(db: PrismaClient, limit: number) {
  return async () => {
    if (limit === 0) throw new ApiError(429, 'DAILY_LIMIT')
    const accepted = await db.$executeRaw`
      INSERT INTO "live_usage" ("day", "attempts")
      VALUES ((CURRENT_TIMESTAMP AT TIME ZONE 'UTC')::date, 1)
      ON CONFLICT ("day") DO UPDATE SET "attempts" = "live_usage"."attempts" + 1
      WHERE "live_usage"."attempts" < ${limit}
    `
    if (accepted !== 1) throw new ApiError(429, 'DAILY_LIMIT')
  }
}
