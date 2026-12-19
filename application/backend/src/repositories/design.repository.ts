import type { PrismaClient } from '../generated/prisma/client'
import type { DesignQuery, NewDesign } from '../models/design.model'

const omit = { png: true, thumbnail: true, objectKey: true, userId: true } as const

export function designRepository(db: PrismaClient) {
  return {
    beginUpload: async (objectKey: string) => {
      await db.imageUpload.create({ data: { objectKey } })
    },
    cancelUpload: async (objectKey: string) => {
      await db.imageUpload.delete({ where: { objectKey } })
    },
    // Claim the upload in the same transaction as the design. If cleanup
    // claimed it first, delete throws and the design cannot reference it.
    async create(data: NewDesign) {
      if (!data.objectKey) return db.design.create({ data, omit })
      const [, design] = await db.$transaction([
        db.imageUpload.delete({ where: { objectKey: data.objectKey } }),
        db.design.create({ data, omit }),
      ])
      return design
    },
    list: (userId: string, { favorite, page, limit }: DesignQuery) =>
      db.design.findMany({
        where: { userId, favorite },
        omit,
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        take: limit + 1,
        skip: (page - 1) * limit,
      }),
    find: (userId: string, id: string) => db.design.findFirst({ where: { userId, id }, omit }),
    image: (userId: string, id: string) =>
      db.design.findFirst({ where: { userId, id }, select: { png: true, objectKey: true } }),
    preview: (userId: string, id: string) =>
      db.design.findFirst({ where: { userId, id }, select: { thumbnail: true, objectKey: true } }),
    savePreview: (userId: string, id: string, thumbnail: Uint8Array<ArrayBuffer>) =>
      db.design.updateMany({
        where: { userId, id, objectKey: null, thumbnail: null },
        data: { thumbnail },
      }),
    nextLocal: () =>
      db.design.findFirst({
        where: { objectKey: null },
        orderBy: { id: 'asc' },
        select: { id: true, png: true },
      }),
    async move(id: string, objectKey: string) {
      await db.$transaction([
        db.imageUpload.delete({ where: { objectKey } }),
        db.design.update({
          where: { id, AND: { objectKey: null } },
          data: { objectKey, png: null, thumbnail: null },
        }),
      ])
    },
    async recoverUploads() {
      await db.$executeRaw`WITH expired AS (
        DELETE FROM image_upload
        WHERE "createdAt" < CURRENT_TIMESTAMP - INTERVAL '1 hour'
        RETURNING "objectKey"
      )
      INSERT INTO image_cleanup ("objectKey")
      SELECT "objectKey" FROM expired ON CONFLICT DO NOTHING`
    },
    countLocal: () => db.design.count({ where: { objectKey: null } }),
    pending: (after?: string) =>
      db.imageCleanup.findMany({
        where: after ? { objectKey: { gt: after } } : {},
        orderBy: { objectKey: 'asc' },
        take: 50,
      }),
    cleaned: (objectKey: string) => db.imageCleanup.deleteMany({ where: { objectKey } }),
    favorite: (userId: string, id: string, favorite: boolean) =>
      db.design.updateMany({ where: { userId, id }, data: { favorite } }),
    remove: (userId: string, id: string) => db.design.deleteMany({ where: { userId, id } }),
  }
}
export type DesignRepository = ReturnType<typeof designRepository>
