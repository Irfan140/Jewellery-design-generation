import { createContext, useContext, useState } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { defaults, type Choices } from '../../../shared/studio'
import { request, type Design, type Settings } from './api'

export function createDraft(settings: Settings = defaults, sourceKey = '') {
  return {
    sourceKey,
    prompt: settings.prompt,
    choices: {} as Choices,
    negativePrompt: settings.negativePrompt,
    seed: settings.seed?.toString() ?? '',
    strength: String(settings.strength),
    guidanceScale: String(settings.guidanceScale),
    steps: String(settings.steps),
  }
}

// Keep one draft and one request alive across routes, scoped to the current user.
export function useStudioWorkspace() {
  const cache = useQueryClient()
  const [draft, setDraft] = useState(() => createDraft())
  const generate = useMutation({
    retry: false,
    mutationFn: ({ settings }: { settings: Settings; sourceKey: string }) =>
      request<Design>('', 'POST', settings),
    onSuccess: (design) => {
      void cache.invalidateQueries({ queryKey: ['designs'] })
      cache.setQueryData(['designs', design.id], design)
      toast.success('Your design is ready')
    },
    onError: (error) => toast.error(error.message),
  })
  return { draft, setDraft, generate }
}

export const StudioContext = createContext<ReturnType<typeof useStudioWorkspace> | null>(null)

export function useStudio() {
  const workspace = useContext(StudioContext)
  if (!workspace) throw new Error('Missing studio workspace')
  return workspace
}
