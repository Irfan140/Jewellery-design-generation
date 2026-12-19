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

export type Choices = Partial<Record<keyof typeof options, string>>

// Match jewellery attributes, leaving motifs such as diamond-shaped frames intact.
const attributes = {
  Style:
    /\b(?:hoops?|jhumkas?|studs?|chandeliers?|drops?)\b(?![ -](?:beads?|stones?|pendants?|pearls?)\b)/gi,
  Metal:
    /\b(?:(?:rose|yellow|white)[ -]gold|gold(?:en)?|(?:sterling )?silver|platinum)(?:[ -](?:tone[d]?|plated))?\b/gi,
  Stone:
    /\b(?:(?:white|black|pink|red|green|blue|yellow|clear)[ -])?(?:emeralds?|rub(?:y|ies)|pearls?|diamonds?|sapphires?)(?:[ -]like)?\b(?![ -](?:shape[d]?|cut)\b)/gi,
}

function replacement(kind: keyof Choices, selection: string, match: string, after: string) {
  const word = selection.toLowerCase()
  const plural = /s$/i.test(match)
  if (match.toLowerCase() === word) return match
  if (kind === 'Stone' && match.toLowerCase().includes(word)) return match
  if (kind === 'Style') {
    if (/^\s+earrings?\b/i.test(after)) return word.replace(/s$/, '')
    if (plural && word === 'jhumka') return 'jhumkas'
    return word
  }
  if (kind === 'Stone' && plural) return word === 'ruby' ? 'rubies' : word + 's'
  return word
}

export function buildPrompt(prompt: string, choices: Choices) {
  let text = prompt.trim()
  const additions: string[] = []
  for (const kind of Object.keys(options) as (keyof Choices)[]) {
    const selection = choices[kind]
    if (!selection) continue
    let found = false
    // Older saved prompts may already have comma-separated dropdown values.
    text = text.replace(/[^,]+/g, (part) => {
      if (found && part.trim().match(attributes[kind])?.[0] === part.trim()) return ''
      return part.replace(attributes[kind], (match, offset: number) => {
        found = true
        const next = replacement(kind, selection, match, part.slice(offset + match.length))
        return offset === 0 && /^[A-Z]/.test(match)
          ? next.charAt(0).toUpperCase() + next.slice(1)
          : next
      })
    })
    if (found) text = text.replace(/,+(?=,|$)/g, '')
    else additions.push(selection)
  }
  if (additions.length) text = text.replace(/[.,]+$/, '')
  return [text, ...additions].filter(Boolean).join(', ')
}

export function variation({
  prompt,
  negativePrompt,
  guidanceScale,
  strength,
  steps,
  seed,
}: Design): Settings {
  // Choose uniformly from the other unsigned 32-bit seeds.
  const candidate = Math.floor(Math.random() * 4294967295)
  return {
    prompt,
    negativePrompt,
    guidanceScale,
    strength,
    steps,
    seed: candidate >= seed ? candidate + 1 : candidate,
  }
}

export function generationStatus(started: number, now: number) {
  const seconds = Math.max(0, Math.floor((now - started) / 1000))
  const elapsed = [Math.floor(seconds / 60), seconds % 60]
    .map((n) => String(n).padStart(2, '0'))
    .join(':')
  const message =
    seconds < 10
      ? 'Your design will be saved in History.'
      : seconds < 60
        ? 'The model may be warming up. The first design can take a few minutes.'
        : 'Still waiting for the result. Check History before trying again.'
  return { elapsed, message }
}
