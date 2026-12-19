import { expect, test } from 'bun:test'
import { QueryClient } from '@tanstack/react-query'
import { defaults } from '../../shared/studio'
import { generation } from '../src/schemas/studio'
import { openDraft, resultKey, saveDraft } from '../src/lib/studio'
import { forgetDesign } from '../src/lib/library'

test('returning after background completion keeps inputs and allows another submission', async () => {
  const cache = new QueryClient()
  const draft = openDraft(cache, { ...defaults, prompt: 'Studs', seed: 0 }, 'sample-1')
  draft.values.steps = '31'
  draft.values.negativePrompt = 'text'
  draft.choices.Metal = 'Silver'
  draft.advanced = true
  saveDraft(cache, draft)
  cache.setQueryData(resultKey, { id: 'completed' })
  const restored = openDraft(cache, defaults)
  expect(restored).toEqual(draft)
  expect(generation(restored.values, restored.choices)).toMatchObject({
    prompt: 'Studs, Silver',
    steps: 31,
    seed: 0,
    negativePrompt: 'text',
  })
  expect(cache.getQueryData(resultKey)).toEqual({ id: 'completed' })
  await forgetDesign(cache, 'completed')
  expect(cache.getQueryData(resultKey)).toBeNull()
  expect(openDraft(cache, defaults)).toEqual(draft)
  cache.clear()
})

test('different presets replace the previous preview and accounts never share drafts', () => {
  const cache = new QueryClient()
  saveDraft(cache, openDraft(cache, { ...defaults, prompt: 'Gold hoops' }))
  cache.setQueryData(resultKey, { id: 'previous' })
  const sample = openDraft(cache, { ...defaults, prompt: 'Pearls', seed: 789 }, 'sample-2')
  saveDraft(cache, sample)
  expect(cache.getQueryData(resultKey)).toBeNull()
  expect(openDraft(cache, defaults, 'sample-2').values.seed).toBe('789')
  expect(openDraft(new QueryClient(), defaults).values.prompt).toBe('')
  cache.clear()
})
