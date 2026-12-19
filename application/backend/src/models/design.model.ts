import type { z } from 'zod'
import type { Design } from '../generated/prisma/client'
import type { createDesignSchema, listSchema } from '../schemas/design.schema'

export type CreateDesign = z.infer<typeof createDesignSchema>
export type DesignQuery = z.infer<typeof listSchema>
export type DesignMetadata = Omit<Design, 'png' | 'thumbnail' | 'objectKey' | 'userId'>
export type NewDesign = Omit<Design, 'id' | 'createdAt' | 'favorite'>

export function presentDesign(row: DesignMetadata) {
  return { ...row, seed: Number(row.seed), imageUrl: '/api/designs/' + row.id + '/image' }
}
