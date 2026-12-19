import { resultKey, type StudioResult } from './studio'
import type { QueryClient } from '@tanstack/react-query'
import type { Design } from '@shared/studio'

export type DesignPage = { items: Design[]; hasMore: boolean }

export async function forgetDesign(cache: QueryClient, id: string) {
  // Older responses must not restore a deleted design while the history screen refocuses.
  await Promise.all([
    cache.cancelQueries({ queryKey: ['design', id] }),
    cache.cancelQueries({ queryKey: ['library'] }),
  ])
  cache.setQueryData(['design', id], null)
  const result = cache.getQueryData<StudioResult>(resultKey)
  if (result && 'id' in result && result.id === id) cache.setQueryData(resultKey, null)
  cache.setQueriesData<DesignPage>(
    { queryKey: ['library'] },
    (page) => page && { ...page, items: page.items.filter((item) => item.id !== id) },
  )
}
