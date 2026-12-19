import { createAuthClient } from 'better-auth/react'
import { QueryClient, useQuery } from '@tanstack/react-query'
import { toast } from 'sonner'
export const base = import.meta.env.VITE_API_URL || (import.meta.env.DEV ? 'http://localhost:4100' : location.origin)
export const auth = createAuthClient({ baseURL: base })
export const createCache = () =>
  new QueryClient({
    defaultOptions: { queries: { retry: false, refetchOnWindowFocus: false } },
  })
import type { Design } from '../../../shared/studio'
export type { Design, Settings } from '../../../shared/studio'
const messages: Record<number, string> = {
  400: 'Check the prompt and settings.',
  401: 'Please sign in again.',
  404: 'Design unavailable.',
  409: 'You already have a design in progress.',
  422: 'Try a different description.',
  429: 'Please wait a minute before creating another design.',
  502: 'Check the inference service and try again.',
  503: 'Studio busy. Try again shortly.',
  504: 'Generation timed out. Please try again.',
}
export async function request<T>(path: string, method = 'GET', body?: unknown): Promise<T> {
  const r = await fetch(base + '/api/designs' + path, {
    credentials: 'include',
    method,
    ...(body
      ? { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }
      : {}),
  })
  if (!r.ok) {
    if (r.status === 401) {
      location.replace('/login')
    }
    if (r.status === 429) {
      const code = (await r.json().catch(() => null))?.error
      if (code === 'USER_DAILY_LIMIT')
        throw new Error('You’ve reached your daily design limit. Try again after midnight UTC.')
      if (code === 'DAILY_LIMIT')
        throw new Error('The studio has reached its daily limit. Try again after midnight UTC.')
    }
    throw Error(messages[r.status] || 'Request failed. Please try again.')
  }
  return r.status === 204 ? (undefined as T) : await r.json()
}
export function failure(e: Error) {
  toast.error(e.message)
}
export function useDesigns(page: number, favorite = false, limit = 12) {
  return useQuery({
    queryKey: ['designs', page, favorite, limit],
    queryFn: () =>
      request<{ items: Design[]; hasMore: boolean }>(
        '?limit=' + limit + '&page=' + page + (favorite ? '&favorite=true' : ''),
      ),
  })
}
