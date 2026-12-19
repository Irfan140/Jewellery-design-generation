import type { DesignPage } from '@/lib/library'
import { Platform } from 'react-native'
import { z } from 'zod'
import { auth, base } from '@/lib/auth'
import type { Design, Settings } from '@shared/studio'

const messages: Record<number, string> = {
  400: 'Check your prompt and generation settings.',
  401: 'Your session has expired. Please sign in again.',
  404: 'Design unavailable.',
  409: 'A design is already in progress.',
  422: 'Try a different description.',
  429: 'Please wait a minute before trying again.',
  502: 'Generation failed. Please try again.',
  503: 'The studio is busy. Please try again later.',
  504: 'Generation timed out. Check history before retrying.',
}
export function designPath(id: string) {
  if (!z.uuid().safeParse(id).success) throw new Error('Invalid design.')
  return '/' + id
}
export async function sessionHeaders(): Promise<Record<string, string>> {
  if (Platform.OS === 'web') return {}
  const cookie = await auth.getCookie()
  if (!cookie) {
    auth.$store.notify('$sessionSignal')
    throw new Error(messages[401])
  }
  return { Cookie: cookie }
}
async function request<T>(path: string, method = 'GET', body?: unknown): Promise<T> {
  const headers = await sessionHeaders()
  if (body) headers['Content-Type'] = 'application/json'
  const controller = new AbortController()
  const timeout = setTimeout(() => controller.abort(), 180000)
  try {
    const result = await fetch(base + '/api/designs' + path, {
      method,
      headers,
      signal: controller.signal,
      credentials: Platform.OS === 'web' ? 'include' : 'omit',
      body: body ? JSON.stringify(body) : undefined,
    })
    if (!result.ok) {
      if (result.status === 401) auth.$store.notify('$sessionSignal')
      if (result.status === 429) {
        const code = (await result.json().catch(() => null))?.error
        if (code === 'USER_DAILY_LIMIT')
          throw new Error('You’ve reached your daily design limit. Try again after midnight UTC.')
        if (code === 'DAILY_LIMIT')
          throw new Error('The studio has reached its daily limit. Try again after midnight UTC.')
      }
      throw new Error(messages[result.status] || 'Request failed. Please try again.')
    }
    return result.status === 204 ? (undefined as T) : await result.json()
  } catch (error) {
    if (controller.signal.aborted) throw new Error(messages[504])
    if (error instanceof TypeError)
      throw new Error('Cannot reach JDG. Please check your connection.')
    throw error
  } finally {
    clearTimeout(timeout)
  }
}

export const designs = {
  list: (page: number, favorites: boolean) =>
    request<DesignPage>('?limit=12&page=' + page + (favorites ? '&favorite=true' : '')),
  remove: (id: string) => request<void>(designPath(id), 'DELETE'),
  favorite: (id: string, favorite: boolean) => request<void>(designPath(id), 'PATCH', { favorite }),
  create: (settings: Settings) => request<Design>('', 'POST', settings),
  get: (id: string) => request<Design>(designPath(id)),
  image: (id: string) => base + '/api/designs' + designPath(id) + '/image',
}
