// Run the committed PostgreSQL migration in memory. Bridge Prisma's pg queries
// to PGlite so tests need no external database or TCP port.
import { PGlite } from '@electric-sql/pglite'
import { PrismaPg } from '@prisma/adapter-pg'
import { Pool } from 'pg'
import { PrismaClient } from '../src/generated/prisma/client'

export async function database() {
  const sql = new PGlite()
  await sql.exec(
    await Bun.file(
      new URL('../prisma/migrations/20261213000000_init/migration.sql', import.meta.url),
    ).text(),
  )
  const pool = new Pool()
  const query = async ({ text, values }: { text: string; values: unknown[] }) => {
    const result = await sql.query<unknown[]>(text, values, { rowMode: 'array' })
    const rows = result.rows.map((row) =>
      row.map((value) =>
        value instanceof Date
          ? value.toISOString()
          : typeof value === 'bigint'
            ? value.toString()
            : value,
      ),
    )
    return { rows, fields: result.fields, rowCount: result.affectedRows ?? rows.length }
  }
  Object.assign(pool, {
    query,
    connect: async () => ({ query, on() {}, removeListener() {}, release() {} }),
  })
  const db = new PrismaClient({ adapter: new PrismaPg(pool) })
  return {
    db,
    close: async () => {
      await db.$disconnect()
      await pool.end()
      await sql.close()
    },
  }
}
