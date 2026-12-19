import sharp from 'sharp'
import type { Env } from '../config/env'
import { ApiError } from '../lib/error'
import type { DesignRepository } from '../repositories/design.repository'

export interface ObjectStore {
  put(key: string, bytes: Uint8Array<ArrayBuffer>, type: string): Promise<void>
  read(key: string): Promise<Uint8Array<ArrayBuffer>>
  remove(key: string): Promise<void>
  sign(key: string): string
}

export function r2(env: Env): (ObjectStore & { check(): Promise<void> }) | undefined {
  if (env.IMAGE_STORAGE !== 'r2') return
  const bucket = new Bun.S3Client({
    endpoint: `https://${env.R2_ACCOUNT_ID}.r2.cloudflarestorage.com`,
    region: 'auto',
    bucket: env.R2_BUCKET,
    accessKeyId: env.R2_ACCESS_KEY_ID,
    secretAccessKey: env.R2_SECRET_ACCESS_KEY,
  })
  return {
    async check() {
      await bucket.list({ prefix: 'designs/', maxKeys: 1 })
    },
    async put(key, bytes, type) {
      await bucket.write(key, bytes, { type })
    },
    read: async (key) => new Uint8Array(await bucket.file(key).arrayBuffer()),
    remove: async (key) => {
      await bucket.delete(key)
    },
    sign: (key) => bucket.presign(key, { method: 'GET', expiresIn: 120 }),
  }
}
export async function preview(png: Uint8Array) {
  return new Uint8Array(
    await sharp(png, { limitInputPixels: 512 * 512 })
      .resize(256, 256, { withoutEnlargement: true })
      .webp({ quality: 82 })
      .toBuffer(),
  )
}
async function discard(store: ObjectStore, key: string) {
  await Promise.all([store.remove(key), store.remove(key + '.webp')])
}
export async function upload(
  repo: Pick<DesignRepository, 'beginUpload' | 'cancelUpload'>,
  store: ObjectStore,
  png: Uint8Array<ArrayBuffer>,
  thumbnail: Uint8Array<ArrayBuffer>,
  verify = false,
) {
  const key = 'designs/' + crypto.randomUUID() + '.png'
  await repo.beginUpload(key)
  try {
    await store.put(key, png, 'image/png')
    await store.put(key + '.webp', thumbnail, 'image/webp')
    if (
      verify &&
      (!Buffer.from(png).equals(await store.read(key)) ||
        !Buffer.from(thumbnail).equals(await store.read(key + '.webp')))
    )
      throw new Error('Verification failed')
    return key
  } catch {
    // No design write has started. Keep the record if either removal fails.
    try {
      await discard(store, key)
      await repo.cancelUpload(key)
    } catch {
      // Recovery will retry both objects after the grace period.
    }
    throw new ApiError(502, 'IMAGE_UPLOAD_FAILED')
  }
}

export async function migrateNext(repo: DesignRepository, store: ObjectStore) {
  const row = await repo.nextLocal()
  if (!row?.png) return false
  const key = await upload(repo, store, row.png, await preview(row.png), true)
  await repo.move(row.id, key)
  return true
}

// Advance beyond failed keys so a persistent error cannot block later rows.
export function cleanupWorker(
  repo: DesignRepository,
  store: ObjectStore,
  report: (failed: number) => void,
) {
  let after: string | undefined
  let running: Promise<boolean> | undefined
  async function batch() {
    if (!after) await repo.recoverUploads()
    const rows = await repo.pending(after)
    let failed = 0
    for (const { objectKey } of rows) {
      try {
        await discard(store, objectKey)
        await repo.cleaned(objectKey)
      } catch {
        failed++
      }
    }
    after = rows.length === 50 ? rows.at(-1)?.objectKey : undefined
    if (failed) report(failed)
    return rows.length === 50
  }
  function run() {
    running ??= batch().finally(() => {
      running = undefined
    })
    return running
  }
  return { run, batch }
}

export async function cleanup(repo: DesignRepository, store: ObjectStore) {
  let failed = 0
  const worker = cleanupWorker(repo, store, (n) => {
    failed += n
  })
  while (await worker.batch()) {
    // Drain one pass. Failed keys stay queued for the next invocation.
  }
  if (failed) throw Error('Object deletion incomplete')
}
