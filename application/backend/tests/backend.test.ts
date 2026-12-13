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
  await auth.api.signOut({ headers })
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
