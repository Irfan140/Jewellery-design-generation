import { z } from 'zod'

const origin = z
  .string()
  .url()
  .refine((value) => {
    try {
      const url = new URL(value)
      return (
        url.origin === value &&
        (url.protocol === 'https:' ||
          (url.protocol === 'http:' && ['localhost', '127.0.0.1'].includes(url.hostname)))
      )
    } catch {
      return false
    }
  }, 'Use an HTTPS origin or local HTTP origin without a trailing slash')

export const envSchema = z
  .object({
    NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
    PORT: z.coerce.number().int().min(1).max(65535).default(4100),
    FRONTEND_ORIGIN: origin,
    BETTER_AUTH_URL: origin,
    BETTER_AUTH_SECRET: z.string().min(32),
    GOOGLE_CLIENT_ID: z.string().trim().optional(),
    GOOGLE_CLIENT_SECRET: z.string().trim().optional(),
    DATABASE_URL: z
      .string()
      .url()
      .regex(/^postgres(ql)?:\/\//),
    INFERENCE_URL: origin,
    INFERENCE_API_KEY: z.string().regex(/^[!-~]{32,}$/),
    INFERENCE_MODE: z.enum(['mock', 'live']).default('mock'),
    LIVE_DAILY_LIMIT: z.coerce.number().int().min(0).max(100000).default(50),
    LIVE_USER_DAILY_LIMIT: z.coerce.number().int().min(0).max(100000).default(10),
    TRUST_LOCAL_PROXY: z.enum(['true', 'false', 'docker']).default('false'),
    IMAGE_STORAGE: z.enum(['postgres', 'r2']).default('postgres'),
    R2_ACCOUNT_ID: z.string().optional(),
    R2_BUCKET: z.string().optional(),
    R2_ACCESS_KEY_ID: z.string().optional(),
    R2_SECRET_ACCESS_KEY: z.string().optional(),
    LOG_LEVEL: z.enum(['debug', 'info', 'warn', 'error', 'silent']).default('info'),
  })
  .superRefine((env, ctx) => {
    if (env.IMAGE_STORAGE === 'r2') {
      for (const key of [
        'R2_ACCOUNT_ID',
        'R2_BUCKET',
        'R2_ACCESS_KEY_ID',
        'R2_SECRET_ACCESS_KEY',
      ] as const)
        if (!env[key]?.trim())
          ctx.addIssue({ code: 'custom', path: [key], message: 'Required for R2' })
      if (!/^[a-f0-9]{32}$/i.test(env.R2_ACCOUNT_ID ?? ''))
        ctx.addIssue({
          code: 'custom',
          path: ['R2_ACCOUNT_ID'],
          message: 'Expected Cloudflare account ID',
        })
    }
    if (Boolean(env.GOOGLE_CLIENT_ID) !== Boolean(env.GOOGLE_CLIENT_SECRET))
      ctx.addIssue({
        code: 'custom',
        path: ['GOOGLE_CLIENT_ID'],
        message: 'Set both Google credentials or neither',
      })
    if (env.INFERENCE_MODE === 'mock' && env.INFERENCE_URL.endsWith('.modal.run'))
      ctx.addIssue({
        code: 'custom',
        path: ['INFERENCE_URL'],
        message: 'Use local FastAPI for mock mode or enable live mode for Modal',
      })
    if (env.NODE_ENV === 'production') {
      for (const k of ['BETTER_AUTH_URL', 'FRONTEND_ORIGIN'] as const)
        if (!env[k].startsWith('https://'))
          ctx.addIssue({ code: 'custom', path: [k], message: 'HTTPS required' })
      if (!env.GOOGLE_CLIENT_ID)
        ctx.addIssue({
          code: 'custom',
          path: ['GOOGLE_CLIENT_ID'],
          message: 'Google OAuth credentials required in production',
        })
    }
  })
export type Env = z.infer<typeof envSchema>

export function readEnv() {
  const parsed = envSchema.safeParse(process.env)
  if (!parsed.success)
    throw new Error(parsed.error.issues.map((i) => i.path.join('.') + ' ' + i.message).join('\n'))
  return parsed.data
}
