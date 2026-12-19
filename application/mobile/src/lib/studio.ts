import type { QueryClient } from '@tanstack/react-query'
import { formValues, type Choices } from '../schemas/studio'
import type { Settings } from '../../../shared/studio'

export const studioKey = ['studio'] as const

export type StudioDraft = {
  source?: string
  values: ReturnType<typeof formValues>
  choices: Choices
  advanced: boolean
}

export type StudioResult = { id: string } | { error: string; settings: Settings } | null

export const resultKey = [...studioKey, 'result']
const draftKey = [...studioKey, 'draft']

export function openDraft(cache: QueryClient, initial: Settings, source?: string): StudioDraft {
  const saved = cache.getQueryData<StudioDraft>(draftKey)
  if (saved && (!source || source === saved.source)) return saved
  return { source, values: formValues(initial), choices: {}, advanced: false }
}

export function saveDraft(cache: QueryClient, draft: StudioDraft) {
  const previous = cache.getQueryData<StudioDraft>(draftKey)
  if (draft.source !== previous?.source) cache.setQueryData(resultKey, null)
  cache.setQueryData(draftKey, draft)
}
