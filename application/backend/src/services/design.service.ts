import { ApiError } from '../lib/error'
import { presentDesign, type CreateDesign, type DesignQuery } from '../models/design.model'
import type { DesignRepository } from '../repositories/design.repository'
import type { Generate } from './inference.service'

function required<T>(row: T | null) {
  if (row === null) throw new ApiError(404, 'DESIGN_NOT_FOUND')
  return row
}

export function designService(
  repo: DesignRepository,
  generate: Generate,
  reserve?: () => Promise<void>,
) {
  const active = new Set<string>()
  return {
    async create(userId: string, input: CreateDesign) {
      if (active.has(userId)) throw new ApiError(409, 'GENERATION_IN_PROGRESS')
      active.add(userId)
      try {
        await reserve?.()
        const result = await generate(input)
        return presentDesign(await repo.create({ ...input, ...result, userId }))
      } finally {
        active.delete(userId)
      }
    },
    async list(userId: string, query: DesignQuery) {
      const rows = await repo.list(userId, query)
      return {
        items: rows.slice(0, query.limit).map(presentDesign),
        page: query.page,
        hasMore: rows.length > query.limit,
      }
    },
    async get(userId: string, id: string) {
      return presentDesign(required(await repo.find(userId, id)))
    },
    async image(userId: string, id: string) {
      return required(await repo.image(userId, id)).png
    },
    async favorite(userId: string, id: string, value: boolean) {
      if (!(await repo.favorite(userId, id, value)).count)
        throw new ApiError(404, 'DESIGN_NOT_FOUND')
    },
    async remove(userId: string, id: string) {
      if (!(await repo.remove(userId, id)).count) throw new ApiError(404, 'DESIGN_NOT_FOUND')
    },
  }
}
export type DesignService = ReturnType<typeof designService>
