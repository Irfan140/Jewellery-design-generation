import { test, expect } from 'bun:test'
import { QueryClient } from '@tanstack/react-query'
import { forgetDesign } from '../src/lib/library'

test('deleting a design clears its preview and every cached list before returning to history', async () => {
  const cache = new QueryClient()
  const items = [{ id: 'keep' }, { id: 'removed' }]
  const keys = [
    ['library', false, 2],
    ['library', true, 1],
  ]
  for (const key of keys) cache.setQueryData(key, { items, hasMore: true })
  cache.setQueryData(['design', 'removed'], items[1])
  cache.setQueryData(['design', 'keep'], items[0])
  await forgetDesign(cache, 'removed')
  for (const key of keys)
    expect(cache.getQueryData(key)).toEqual({ items: [items[0]], hasMore: true })
  expect(cache.getQueryData(['design', 'removed'])).toBeNull()
  expect(cache.getQueryData(['design', 'keep'])).toEqual(items[0])
  cache.clear()
})
