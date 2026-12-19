import type { PrismaClient } from '../generated/prisma/client'
import type { DesignQuery, NewDesign } from '../models/design.model'

const omit = { png: true, thumbnail: true, objectKey: true, userId: true } as const

export function designRepository(db: PrismaClient) {
  return {
    create: (data: NewDesign) => db.design.create({ data, omit }),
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
    move: (id: string, objectKey: string) =>
      db.design.updateMany({
        where: { id, objectKey: null },
        data: { objectKey, png: null, thumbnail: null },
      }),
    async queueUnused(objectKey: string) {
      // A write may have committed even if its response was lost.
      if (!(await db.design.findUnique({ where: { objectKey }, select: { id: true } })))
        await db.imageCleanup.upsert({ where: { objectKey }, create: { objectKey }, update: {} })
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
