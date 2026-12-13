import type { PrismaClient } from '../generated/prisma/client'
import type { DesignQuery, NewDesign } from '../models/design.model'

const omit = { png: true, userId: true } as const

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
      db.design.findFirst({ where: { userId, id }, select: { png: true } }),
    favorite: (userId: string, id: string, favorite: boolean) =>
      db.design.updateMany({ where: { userId, id }, data: { favorite } }),
    remove: (userId: string, id: string) => db.design.deleteMany({ where: { userId, id } }),
  }
}
export type DesignRepository = ReturnType<typeof designRepository>
