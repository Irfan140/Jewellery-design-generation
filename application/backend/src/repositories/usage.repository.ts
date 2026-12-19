import type { PrismaClient } from '../generated/prisma/client'
import { ApiError } from '../lib/error'

// Reserve both budgets before dispatch. Timed-out GPU calls may still incur charges.
export function liveBudget(db: PrismaClient, limit: number, perUser: number) {
  return async (userId: string) => {
    const [row] = await db.$queryRaw<{ result: string }[]>`
      SELECT reserve_live_attempt(${userId}, ${limit}::integer, ${perUser}::integer) AS result
    `
    if (row?.result === 'DAILY_LIMIT' || row?.result === 'USER_DAILY_LIMIT')
      throw new ApiError(429, row.result)
    if (row?.result !== 'OK') throw new ApiError(503, 'BUDGET_UNAVAILABLE')
  }
}
