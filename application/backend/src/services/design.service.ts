import { ApiError } from '../lib/error'
import { presentDesign, type CreateDesign, type DesignQuery } from '../models/design.model'
import type { DesignRepository } from '../repositories/design.repository'
import { cleanupWorker, preview, upload, type ObjectStore } from './storage.service'
import type { Generate } from './inference.service'

function required<T>(row: T | null) {
  if (row === null) throw new ApiError(404, 'DESIGN_NOT_FOUND')
  return row
}

export function designService(
  repo: DesignRepository,
  generate: Generate,
  reserve?: (userId: string) => Promise<void>,
  store?: ObjectStore,
  onCleanupError: (failed: number) => void = () => {},
) {
  const worker = store && cleanupWorker(repo, store, onCleanupError)
  const drain = async () => {
    try {
      return await worker?.run()
    } catch {
      onCleanupError(0)
      return false
    }
  }
  const active = new Set<string>()
  return {
    startCleanup(idleMs = 3_600_000) {
      if (!worker) return () => {}
      let stopped = false
      let timer: ReturnType<typeof setTimeout> | undefined
      async function poll() {
        const more = await drain()
        if (stopped) return
        timer = setTimeout(poll, more ? 60_000 : idleMs)
        timer.unref()
      }
      void poll()
      return () => {
        stopped = true
        clearTimeout(timer)
      }
    },
    async create(userId: string, input: CreateDesign) {
      if (active.has(userId)) throw new ApiError(409, 'GENERATION_IN_PROGRESS')
      active.add(userId)
      try {
        await reserve?.(userId)
        const { png, ...result } = await generate(input)
        const thumbnail = await preview(png)
        const image = store
          ? { objectKey: await upload(repo, store, png, thumbnail), png: null, thumbnail: null }
          : { objectKey: null, png, thumbnail }
        return presentDesign(await repo.create({ ...input, ...result, ...image, userId }))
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
    async image(userId: string, id: string, small = false, direct = false) {
      function remote(key: string) {
        if (!store) throw new ApiError(503, 'IMAGE_STORAGE_UNAVAILABLE')
        return direct ? store.sign(key) : store.read(key)
      }
      if (small) {
        const row = required(await repo.preview(userId, id))
        if (row.objectKey) return remote(row.objectKey + '.webp')
        if (row.thumbnail) return row.thumbnail
      }
      const row = required(await repo.image(userId, id))
      if (row.objectKey) return remote(row.objectKey + (small ? '.webp' : ''))
      const png = required(row.png)
      if (!small) return png
      const thumbnail = await preview(png)
      await repo.savePreview(userId, id, thumbnail)
      return thumbnail
    },
    async favorite(userId: string, id: string, value: boolean) {
      if (!(await repo.favorite(userId, id, value)).count)
        throw new ApiError(404, 'DESIGN_NOT_FOUND')
    },
    async remove(userId: string, id: string) {
      if (!(await repo.remove(userId, id)).count) throw new ApiError(404, 'DESIGN_NOT_FOUND')
      await drain()
    },
  }
}
export type DesignService = ReturnType<typeof designService>
