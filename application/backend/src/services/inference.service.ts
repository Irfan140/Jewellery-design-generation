import type { Env } from '../config/env'
import { ApiError } from '../lib/error'
import type { CreateDesign } from '../models/design.model'
import { inferenceSchema } from '../schemas/design.schema'

// Enforce the size bound while reading, even if the server omits Content-Length.
async function readResult(response: Response) {
  const reader = response.body?.getReader()
  if (!reader) throw new ApiError(502, 'INFERENCE_ERROR')
  let bytes = 0
  const chunks: Uint8Array[] = []
  while (true) {
    const { value, done } = await reader.read()
    if (done) break
    bytes += value.byteLength
    if (bytes > 3100000) {
      await reader.cancel()
      throw new ApiError(502, 'INFERENCE_TOO_LARGE')
    }
    chunks.push(value)
  }
  return inferenceSchema.parse(JSON.parse(Buffer.concat(chunks).toString('utf8')))
}

export function inferenceService(
  env: Env,
  send: (url: string, init: RequestInit) => Promise<Response> = fetch,
) {
  return async (input: CreateDesign) => {
    const signal = AbortSignal.timeout(155000)
    try {
      const res = await send(env.INFERENCE_URL + '/v1/generate', {
        method: 'POST',
        redirect: 'error',
        signal,
        headers: { 'Content-Type': 'application/json', 'X-API-Key': env.INFERENCE_API_KEY },
        body: JSON.stringify({
          prompt: input.prompt,
          negative_prompt: input.negativePrompt,
          seed: input.seed,
          strength: input.strength,
          steps: input.steps,
          guidance_scale: input.guidanceScale,
          num_images: 1,
        }),
      })
      if (!res.ok) {
        await res.body?.cancel()
        if (res.status === 422) throw new ApiError(422, 'GENERATION_REJECTED')
        if (res.status === 504) throw new ApiError(504, 'INFERENCE_TIMEOUT')
        if ([429, 503].includes(res.status)) throw new ApiError(503, 'INFERENCE_BUSY')
        throw new ApiError(502, 'INFERENCE_ERROR')
      }
      const result = await readResult(res)
      const img = result.images[0]
      if (
        result.mode !== env.INFERENCE_MODE ||
        result.seed !== img.seed ||
        (input.seed !== undefined && input.seed !== img.seed)
      )
        throw new ApiError(502, 'INFERENCE_MISMATCH')
      const png = Buffer.from(img.url.slice('data:image/png;base64,'.length), 'base64')
      if (
        png.length < 33 ||
        png.subarray(0, 8).toString('hex') !== '89504e470d0a1a0a' ||
        png.toString('ascii', 12, 16) !== 'IHDR' ||
        png.readUInt32BE(16) !== 512 ||
        png.readUInt32BE(20) !== 512
      )
        throw new ApiError(502, 'INVALID_IMAGE')
      return {
        seed: BigInt(img.seed),
        mode: result.mode,
        generationSeconds: result.generation_time,
        png: new Uint8Array(png),
        adapter: 'original_1200',
      }
    } catch (error) {
      if (error instanceof ApiError) throw error
      if (signal.aborted) throw new ApiError(504, 'INFERENCE_TIMEOUT')
      throw new ApiError(502, 'INFERENCE_ERROR')
    }
  }
}
export type Generate = ReturnType<typeof inferenceService>
