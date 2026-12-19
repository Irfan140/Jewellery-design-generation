import sharp from 'sharp'
import { cleanup, migrateNext, r2, type ObjectStore } from '../src/services/storage.service'
import { liveBudget } from '../src/repositories/usage.repository'
import { afterAll, beforeAll, expect, test } from 'bun:test'
import { database } from './postgres'
import { envSchema } from '../src/config/env'
import { createAuth } from '../src/config/auth'
import { createDesignSchema, listSchema } from '../src/schemas/design.schema'
import { designRepository } from '../src/repositories/design.repository'
import { designService } from '../src/services/design.service'
import { inferenceService } from '../src/services/inference.service'

const env = envSchema.parse({
  NODE_ENV: 'test',
  BETTER_AUTH_URL: 'http://localhost:3000',
  FRONTEND_ORIGIN: 'http://localhost:5173',
  BETTER_AUTH_SECRET: crypto.randomUUID(),
  DATABASE_URL: 'postgresql://localhost/test',
  INFERENCE_URL: 'http://localhost:8000',
  INFERENCE_API_KEY: crypto.randomUUID(),
})
let pg: Awaited<ReturnType<typeof database>>
beforeAll(async () => {
  pg = await database()
}, 30000)
afterAll(async () => {
  await pg?.close()
})

test('email registration, sign-in, persisted session and logout', async () => {
  const auth = createAuth(pg.db, env)
  const body = { email: 'tester@example.com', password: 'Example-test-12345' }
  const user = await auth.api.signUpEmail({ body: { ...body, name: 'Tester' } })
  const login = await auth.api.signInEmail({ body, asResponse: true })
  expect(login.status).toBe(200)
  const headers = new Headers({ cookie: login.headers.getSetCookie()[0]!.split(';')[0]! })
  expect((await auth.api.getSession({ headers }))?.user.id).toBe(user.user.id)
  headers.set('Content-Type', 'application/json')
  const logout = () =>
    auth.handler(
      new Request(env.BETTER_AUTH_URL + '/api/auth/sign-out', {
        method: 'POST',
        headers,
        body: '{}',
      }),
    )
  expect((await logout()).status).toBe(403)
  headers.set('Origin', env.BETTER_AUTH_URL)
  expect((await logout()).status).toBe(200)
  expect(await auth.api.getSession({ headers })).toBeNull()
}, 20000)

test('Google sign-in starts OAuth using the configured callback', async () => {
  const auth = createAuth(pg.db, {
    ...env,
    GOOGLE_CLIENT_ID: 'test-client',
    GOOGLE_CLIENT_SECRET: 'test-secret',
  })
  const result = await auth.api.signInSocial({
    body: { provider: 'google', callbackURL: env.FRONTEND_ORIGIN, disableRedirect: true },
  })
  const url = new URL(result.url!)
  expect(url.hostname).toBe('accounts.google.com')
  expect(url.searchParams.get('redirect_uri')).toBe(
    env.BETTER_AUTH_URL + '/api/auth/callback/google',
  )
})

test('validation rejects prompt abuse, unexpected ownership and invalid options', () => {
  for (const invalid of [
    { prompt: ' ' },
    { userId: 'other' },
    { steps: 51 },
    { seed: -1 },
    { strength: 2 },
  ]) {
    expect(createDesignSchema.safeParse({ prompt: 'gold', ...invalid }).success).toBe(false)
  }
  expect(listSchema.parse({ favorite: 'false' }).favorite).toBe(false)
  expect(envSchema.safeParse({ ...env, GOOGLE_CLIENT_ID: 'incomplete' }).success).toBe(false)
})

test('generation persists PNG, protects ownership and supports filtering and deletion', async () => {
  const repo = designRepository(pg.db)
  const owner = await pg.db.user.create({
    data: { id: 'owner', name: 'O', email: 'o@example.com' },
  })
  const png = await Bun.file('../inference/app/fixtures/p01_519.png').bytes()
  const seed = 4294967295
  const send = async (_url: unknown, init?: RequestInit) => {
    expect(new Headers(init?.headers).get('X-API-Key')).toBe(env.INFERENCE_API_KEY)
    expect(JSON.parse(String(init?.body))).toMatchObject({
      num_images: 1,
      seed,
      guidance_scale: 7,
      strength: 0.8,
    })
    return Response.json({
      success: true,
      mode: 'mock',
      generation_time: 0.01,
      seed,
      images: [{ seed, url: 'data:image/png;base64,' + Buffer.from(png).toString('base64') }],
    })
  }
  const service = designService(repo, inferenceService(env, send))
  const saved = await service.create(
    owner.id,
    createDesignSchema.parse({ prompt: 'green earrings', seed }),
  )
  expect(saved.seed).toBe(seed)
  expect(saved).not.toHaveProperty('png')
  expect(saved).not.toHaveProperty('userId')
  expect(await service.image(owner.id, saved.id)).toEqual(png)
  for (const call of [
    () => service.get('other', saved.id),
    () => service.image('other', saved.id),
    () => service.favorite('other', saved.id, true),
    () => service.remove('other', saved.id),
  ]) {
    await expect(call()).rejects.toThrow('DESIGN_NOT_FOUND')
  }
  const query = listSchema.parse({ favorite: 'true' })
  expect((await service.list(owner.id, query)).items).toHaveLength(0)
  await service.favorite(owner.id, saved.id, true)
  expect((await service.list(owner.id, query)).items).toHaveLength(1)
  await service.remove(owner.id, saved.id)
  await expect(service.get(owner.id, saved.id)).rejects.toThrow('DESIGN_NOT_FOUND')
})

test('rejects wrong mode, wrong seed and invalid PNGs', async () => {
  const input = createDesignSchema.parse({ prompt: 'gold drops', seed: 12 })
  for (const [mode, seed, message] of [
    ['live', 12, 'INFERENCE_MISMATCH'],
    ['mock', 11, 'INFERENCE_MISMATCH'],
    ['mock', 12, 'INVALID_IMAGE'],
  ] as const) {
    const send = async () =>
      Response.json({
        success: true,
        mode,
        generation_time: 1,
        seed,
        images: [{ seed, url: 'data:image/png;base64,AAAA' }],
      })
    await expect(inferenceService(env, send)(input)).rejects.toThrow(message)
  }
})

test('Google callback requires the cookie from the same login attempt', async () => {
  const auth = createAuth(pg.db, {
    ...env,
    GOOGLE_CLIENT_ID: 'test-client',
    GOOGLE_CLIENT_SECRET: 'test-secret',
  })
  const base = env.BETTER_AUTH_URL + '/api/auth'
  const start = await auth.handler(
    new Request(base + '/sign-in/social', {
      method: 'POST',
      headers: { Origin: env.BETTER_AUTH_URL, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        provider: 'google',
        callbackURL: base + '/get-session',
        disableRedirect: true,
      }),
    }),
  )
  const state = new URL(((await start.json()) as { url: string }).url).searchParams.get('state')
  const cookie = start.headers
    .getSetCookie()
    .map((c) => c.split(';')[0])
    .join('; ')
  // Simulate a cancelled login to exercise state validation without contacting Google.
  const callback = async (value: string) => {
    const response = await auth.handler(
      new Request(base + '/callback/google?error=access_denied&state=' + state, {
        headers: { cookie: value },
      }),
    )
    return new URL(response.headers.get('location')!, base).searchParams.get('error')
  }
  expect(await callback('')).toBe('state_mismatch')
  expect(await callback(cookie)).toBe('access_denied')
  expect(await callback(cookie)).toBe('state_mismatch')
})

test('daily budget is shared, counts failures and stops dispatch at the limit', async () => {
  for (const id of ['one', 'two'])
    await pg.db.user.create({ data: { id, name: id, email: id + '@example.com' } })
  const budget = liveBudget(pg.db, 2, 1)
  let calls = 0
  const service = designService(
    designRepository(pg.db),
    async () => {
      calls++
      throw Error('upstream failed')
    },
    budget,
  )
  const input = createDesignSchema.parse({ prompt: 'gold' })
  await expect(service.create('one', input)).rejects.toThrow('upstream failed')
  await expect(service.create('one', input)).rejects.toThrow('USER_DAILY_LIMIT')
  expect((await pg.db.liveUsage.findFirst())?.attempts).toBe(1)
  const results = await Promise.allSettled([budget('two'), liveBudget(pg.db, 2, 1)('two')])
  expect(results.filter((r) => r.status === 'fulfilled')).toHaveLength(1)
  await expect(service.create('two', input)).rejects.toThrow('DAILY_LIMIT')
  expect(calls).toBe(1)
  expect((await pg.db.userLiveUsage.findUnique({ where: { userId: 'two' } }))?.attempts).toBe(1)
  await expect(liveBudget(pg.db, 20, 0)('one')).rejects.toThrow('USER_DAILY_LIMIT')
  await pg.db.userLiveUsage.update({
    where: { userId: 'one' },
    data: { day: new Date('2000-01-01') },
  })
  await liveBudget(pg.db, 20, 1)('one')
  expect((await pg.db.userLiveUsage.findUnique({ where: { userId: 'one' } }))?.attempts).toBe(1)
  await expect(liveBudget(pg.db, 0, 1)('one')).rejects.toThrow('DAILY_LIMIT')
})

test('rejects oversized inference responses before JSON parsing', async () => {
  const generate = inferenceService(env, async () => new Response(new Uint8Array(3100001)))
  await expect(generate(createDesignSchema.parse({ prompt: 'studs' }))).rejects.toThrow(
    'INFERENCE_TOO_LARGE',
  )
})

test('rejects accidental live endpoint in mock mode and invalid database text', () => {
  expect(envSchema.safeParse({ ...env, INFERENCE_URL: 'https://test.modal.run' }).success).toBe(
    false,
  )
  expect(createDesignSchema.safeParse({ prompt: 'test\0' }).success).toBe(false)
})

test('rejects overlapping generation and releases user lock after failure', async () => {
  let finish!: () => void
  const waiting = new Promise<void>((resolve) => {
    finish = resolve
  })
  const service = designService(designRepository(pg.db), async () => {
    await waiting
    throw Error('cancelled')
  })
  const input = createDesignSchema.parse({ prompt: 'studs' })
  const first = service.create('same', input)
  await expect(service.create('same', input)).rejects.toThrow('GENERATION_IN_PROGRESS')
  finish()
  await expect(first).rejects.toThrow('cancelled')
  await expect(service.create('same', input)).rejects.toThrow('cancelled')
})

test('native session accepts the JDG scheme and rejects unrelated origins', async () => {
  const auth = createAuth(pg.db, {
    ...env,
    GOOGLE_CLIENT_ID: 'test-client',
    GOOGLE_CLIENT_SECRET: 'test-secret',
  })
  const signup = await auth.api.signUpEmail({
    body: { name: 'Mobile', email: 'mobile@example.com', password: 'Example-test-12345' },
    asResponse: true,
  })
  const cookie = signup.headers.getSetCookie()[0]!.split(';')[0]!
  const send = (path: string, origin: string, body: object, browserOrigin?: string) =>
    auth.handler(
      new Request(env.BETTER_AUTH_URL + '/api/auth/' + path, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'expo-origin': origin,
          ...(browserOrigin ? { origin: browserOrigin } : {}),
          cookie,
        },
        body: JSON.stringify(body),
      }),
    )
  const social = (callbackURL: string) =>
    send('sign-in/social', 'jdgstudio://', { provider: 'google', callbackURL })
  expect((await social('anotherapp://login')).status).toBe(403)
  expect((await social('jdgstudio://login')).status).toBe(200)
  expect((await send('sign-out', 'anotherapp://', {})).status).toBe(403)
  expect((await send('sign-out', 'jdgstudio://', {}, 'https://untrusted.example')).status).toBe(403)
  expect((await send('sign-out', 'jdgstudio://', {})).status).toBe(200)
  expect(await auth.api.getSession({ headers: new Headers({ cookie }) })).toBeNull()
})

test('private originals, thumbnails, migration verification and deletion retries', async () => {
  const repo = designRepository(pg.db)
  const userId = 'storage-owner'
  await pg.db.user.create({ data: { id: userId, name: 'Test', email: 'storage@example.com' } })
  const png = await Bun.file('../inference/app/fixtures/p01_519.png').bytes()
  const generate = async () => ({
    png,
    mode: 'mock' as const,
    generationSeconds: 1,
    seed: 1n,
    adapter: 'test',
  })
  const input = createDesignSchema.parse({ prompt: 'gold' })
  const local = designService(repo, generate)
  const saved = await local.create(userId, input)
  expect(saved).not.toHaveProperty('thumbnail')
  await pg.db.design.update({ where: { id: saved.id }, data: { thumbnail: null } })
  const thumb = await local.image(userId, saved.id, true)
  if (typeof thumb === 'string') throw Error('Expected local thumbnail')
  expect(await sharp(thumb).metadata()).toMatchObject({
    width: 256,
    height: 256,
    format: 'webp',
  })
  expect((await repo.preview(userId, saved.id))?.thumbnail).toEqual(thumb)
  const objects = new Map<string, Uint8Array<ArrayBuffer>>()
  let corrupt = true,
    offline = false
  const store: ObjectStore = {
    async put(k, v) {
      objects.set(k, v)
    },
    async read(k) {
      return corrupt ? new Uint8Array() : objects.get(k)!
    },
    async remove(k) {
      if (offline) throw Error('offline')
      objects.delete(k)
    },
    sign: (k) => 'https://example.test/' + k,
  }
  await expect(migrateNext(repo, store)).rejects.toThrow('IMAGE_UPLOAD_FAILED')
  expect(objects.size).toBe(0)
  expect(await local.image(userId, saved.id)).toEqual(png)
  corrupt = false
  expect(await migrateNext(repo, store)).toBe(true)
  expect(await migrateNext(repo, store)).toBe(false)
  expect((await repo.image(userId, saved.id))?.png).toBeNull()
  const remote = designService(repo, generate, undefined, store)
  const created = await remote.create(userId, input)
  expect(created).not.toHaveProperty('objectKey')
  expect(objects.size).toBe(4)
  expect(await pg.db.imageUpload.count()).toBe(0)
  // A failed foreign key check must roll back the upload claim.
  await expect(remote.create('nonexistent-user', input)).rejects.toThrow()
  expect(await pg.db.imageUpload.count()).toBe(1)
  await cleanup(repo, store)
  expect(objects.size).toBe(6)
  await pg.db.imageUpload.updateMany({ data: { createdAt: new Date(0) } })
  await cleanup(repo, store)
  expect(await pg.db.imageUpload.count()).toBe(0)
  expect(objects.size).toBe(4)
  expect(await remote.image(userId, created.id)).toEqual(png)
  await expect(remote.image('other', saved.id, true, true)).rejects.toThrow('DESIGN_NOT_FOUND')
  expect(await remote.image(userId, saved.id, true, true)).toEndWith('.webp')
  expect(await remote.image(userId, saved.id, true)).toEqual(thumb)
  expect(await remote.image(userId, saved.id)).toEqual(png)
  offline = true
  await remote.remove(userId, saved.id)
  expect(await repo.pending()).toHaveLength(1)
  offline = false
  await remote.remove(userId, created.id)
  expect(objects.size).toBe(0)
})

test('R2 needs explicit credentials and signs short-lived reads without network access', () => {
  expect(r2(env)).toBeUndefined()
  expect(envSchema.safeParse({ ...env, IMAGE_STORAGE: 'r2' }).success).toBeFalse()
  const config = envSchema.parse({
    ...env,
    IMAGE_STORAGE: 'r2',
    R2_ACCOUNT_ID: 'a'.repeat(32),
    R2_BUCKET: 'jdg-test',
    R2_ACCESS_KEY_ID: 'test',
    R2_SECRET_ACCESS_KEY: 'test',
  })
  const signed = new URL(r2(config)!.sign('designs/sample.png'))
  expect(signed.host).toBe(config.R2_ACCOUNT_ID + '.r2.cloudflarestorage.com')
  expect(signed.pathname).toBe('/jdg-test/designs/sample.png')
  expect(signed.searchParams.get('X-Amz-Expires')).toBe('120')
})
