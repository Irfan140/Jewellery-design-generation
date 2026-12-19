export type Settings = {
  prompt: string
  negativePrompt: string
  strength: number
  guidanceScale: number
  steps: number
  seed?: number
}
export type Design = Settings & {
  id: string
  favorite: boolean
  createdAt: string
  imageUrl: string
  mode: string
  seed: number
}

export const defaults: Settings = {
  prompt: '',
  negativePrompt: '',
  strength: 0.8,
  steps: 25,
  guidanceScale: 7,
}

export const options = {
  Style: ['Hoops', 'Jhumka', 'Studs', 'Chandelier', 'Drops'],
  Metal: ['Yellow gold', 'Silver', 'Rose gold', 'Platinum'],
  Stone: ['Emerald', 'Ruby', 'Pearl', 'Diamond', 'Sapphire'],
} as const

export function buildPrompt(
  prompt: string,
  choices: Partial<Record<keyof typeof options, string>>,
) {
  return [prompt.trim(), choices.Style, choices.Metal, choices.Stone].filter(Boolean).join(', ')
}
