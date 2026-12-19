import { z } from 'zod'

const seed = z.number().int().min(0).max(4294967295)
export const createDesignSchema = z.strictObject({
  prompt: z
    .string()
    .trim()
    .min(1)
    .max(500)
    .refine((text) => !text.includes('\0'), 'Invalid character'),
  negativePrompt: z
    .string()
    .trim()
    .max(500)
    .refine((text) => !text.includes('\0'), 'Invalid character')
    .default(''),
  seed: seed.optional(),
  strength: z.number().min(0).max(1.2).default(0.8),
  steps: z.number().int().min(5).max(50).default(25),
  guidanceScale: z.number().min(1).max(15).default(7),
})
export const listSchema = z.strictObject({
  page: z.coerce.number().int().min(1).max(10000).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(12),
  favorite: z
    .enum(['true', 'false'])
    .transform((v) => v === 'true')
    .optional(),
})
export const idSchema = z.strictObject({ id: z.uuid() })
export const favoriteSchema = z.strictObject({ favorite: z.boolean() })
export const imageSchema = z
  .strictObject({
    download: z.literal('1').optional(),
    view: z.enum(['full', 'thumbnail']).optional(),
    direct: z.literal('1').optional(),
  })
  .refine((v) => !v.download || (!v.view && !v.direct))
export const inferenceSchema = z.object({
  success: z.literal(true),
  mode: z.enum(['mock', 'live']),
  generation_time: z.number().nonnegative(),
  seed,
  images: z.tuple([
    z.object({ seed, url: z.string().max(3_000_000).startsWith('data:image/png;base64,') }),
  ]),
})
