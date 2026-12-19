import type { Env } from '../config/env'

export function inferenceProbe(env: Env) {
  return async () => {
    const response = await fetch(env.INFERENCE_URL + '/v1/model', {
      redirect: 'error',
      signal: AbortSignal.timeout(8000),
      headers: { 'X-API-Key': env.INFERENCE_API_KEY },
    })
    if (!response.ok || ((await response.json()) as { mode?: string }).mode !== env.INFERENCE_MODE)
      throw Error('Inference unavailable')
  }
}

// Share a bounded check across concurrent callers and limit remote probe frequency.
export function readiness(
  checks: Record<string, () => Promise<unknown>>,
  report: (failed: string[]) => void,
  ttl = 30_000,
  timeout = 9000,
) {
  let cached: Promise<boolean> | undefined
  let expires = 0
  async function probe() {
    const failed: string[] = []
    await Promise.all(
      Object.entries(checks).map(async ([name, check]) => {
        let timer: ReturnType<typeof setTimeout> | undefined
        try {
          await Promise.race([
            check(),
            new Promise((_, reject) => {
              timer = setTimeout(() => reject(Error('timeout')), timeout)
            }),
          ])
        } catch {
          failed.push(name)
        } finally {
          clearTimeout(timer)
        }
      }),
    )
    if (failed.length) report(failed)
    return failed.length === 0
  }
  return () => {
    if (!cached || Date.now() >= expires) {
      expires = Date.now() + ttl
      cached = probe()
    }
    return cached
  }
}
