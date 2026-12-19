import { expo } from '@better-auth/expo'
import { betterAuth } from 'better-auth'
import { prismaAdapter } from 'better-auth/adapters/prisma'
import type { PrismaClient } from '../generated/prisma/client'
import type { Env } from './env'

export function createAuth(db: PrismaClient, env: Env) {
  return betterAuth({
    appName: 'JDG',
    baseURL: env.BETTER_AUTH_URL,
    secret: env.BETTER_AUTH_SECRET,
    trustedOrigins: [env.FRONTEND_ORIGIN, 'jdgstudio://', 'jdgstudio-dev://', 'jdgstudio-prev://'],
    plugins: [expo()],
    database: prismaAdapter(db, { provider: 'postgresql' }),
    emailAndPassword: { enabled: true, minPasswordLength: 10, maxPasswordLength: 128 },
    socialProviders:
      env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET
        ? {
            google: { clientId: env.GOOGLE_CLIENT_ID, clientSecret: env.GOOGLE_CLIENT_SECRET },
          }
        : {},
    account: { accountLinking: { enabled: false } },
    advanced: { disableOriginCheck: false, useSecureCookies: env.NODE_ENV === 'production' },
    rateLimit: { enabled: env.NODE_ENV !== 'test', window: 60, max: 60 },
    logger: { disabled: true },
  })
}
export type Auth = ReturnType<typeof createAuth>
