import { z } from 'zod'
import { buildPrompt, defaults, options, type Settings } from '../../../shared/studio'

export type Choices = Partial<Record<keyof typeof options, string>>
export function formValues(input: Settings = defaults) {
  return {
    prompt: input.prompt,
    negativePrompt: input.negativePrompt,
    seed: input.seed?.toString() ?? '',
    strength: String(input.strength),
    guidanceScale: String(input.guidanceScale),
    steps: String(input.steps),
  }
}
const text = z
  .string()
  .trim()
  .max(500)
  .refine((v) => !v.includes('\0'))
const number = z.string().trim().min(1).pipe(z.coerce.number())
const schema = z.object({
  prompt: text.refine(Boolean),
  negativePrompt: text,
  seed: z.union([
    z.literal('').transform(() => undefined),
    number.pipe(z.int().min(0).max(4294967295)),
  ]),
  steps: number.pipe(z.int().min(5).max(50)),
  guidanceScale: number.pipe(z.number().min(1).max(15)),
  strength: number.pipe(z.number().min(0).max(1.2)),
})
export function generation(values: ReturnType<typeof formValues>, choices: Choices): Settings {
  if (!values.prompt.trim()) throw new Error('Describe your earrings first.')
  const prompt = buildPrompt(values.prompt, choices)
  if (prompt.length > 500)
    throw new Error('Your prompt and options must fit within 500 characters.')
  const result = schema.safeParse({ ...values, prompt })
  if (!result.success)
    throw new Error('Check the prompt and advanced settings. Use numbers within the ranges shown.')
  return result.data
}
