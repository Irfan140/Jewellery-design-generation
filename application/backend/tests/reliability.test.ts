import { test, expect } from 'bun:test'
import { readiness } from '../src/services/readiness.service'
import { cleanupWorker, upload, type ObjectStore } from '../src/services/storage.service'
import type { DesignRepository } from '../src/repositories/design.repository'

test('readiness shares concurrent checks and reports only failed names on timeout and error', async () => {
  let calls = 0
  const failed: string[][] = []
  const check = readiness(
    {
      database: async () => {
        calls++
      },
      storage: async () => {
        throw Error('sensitive details')
      },
      inference: () => new Promise(() => {}),
    },
    (names) => failed.push(names),
    10000,
    10,
  )
  expect(await Promise.all([check(), check()])).toEqual([false, false])
  expect(await check()).toBeFalse()
  expect(calls).toBe(1)
  expect(failed).toEqual([['storage', 'inference']])
  expect(await readiness({ database: async () => 1 }, () => {})()).toBeTrue()
})

test('cleanup deduplicates overlapping runs, advances past failed keys and retries later', async () => {
  const keys = new Set(Array.from({ length: 51 }, (_, i) => String(i + 100)))
  let calls = 0
  const repo = {
    recoverUploads: async () => {},
    pending: async (after?: string) => {
      calls++
      return Array.from(keys)
        .filter((k) => !after || k > after)
        .slice(0, 50)
        .map((objectKey) => ({ objectKey }))
    },
    cleaned: async (key: string) => {
      keys.delete(key)
      return { count: 1 }
    },
  }
  let offline = true
  const store = {
    remove: async (key: string) => {
      if (offline && key === '100.webp') throw Error('offline')
    },
  }
  const failures: number[] = []
  const worker = cleanupWorker(repo as DesignRepository, store as ObjectStore, (n) =>
    failures.push(n),
  )
  await Promise.all([worker.run(), worker.run()])
  expect(calls).toBe(1)
  expect(keys.size).toBe(2)
  await worker.run()
  expect([...keys]).toEqual(['100'])
  offline = false
  await worker.run()
  expect(keys.size).toBe(0)
  expect(failures).toEqual([1])
})

test('failed cleanup of a partial upload is persisted for retry', async () => {
  const pending: string[] = []
  const store = {
    sign: () => '',
    read: async () => new Uint8Array(),
    async put(key: string) {
      expect(pending).toHaveLength(1)
      if (key.endsWith('.webp')) throw Error('offline')
    },
    async remove() {
      throw Error('offline')
    },
  }
  const repo = {
    async cancelUpload() {
      pending.pop()
    },
    async beginUpload(key: string) {
      pending.push(key)
    },
  }
  await expect(upload(repo, store, new Uint8Array(), new Uint8Array())).rejects.toThrow(
    'IMAGE_UPLOAD_FAILED',
  )
  expect(pending).toHaveLength(1)
  expect(pending[0]).toStartWith('designs/')
})
