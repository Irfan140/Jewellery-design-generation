import { expect, test } from 'bun:test'
import { formValues, generation } from '../src/schemas/studio'
import { defaults, generationStatus, variation } from '../../shared/studio'
const sample = { ...defaults, prompt: 'Pearl studs', seed: 0 }
test('preserves seed zero, permits random seed and strips metadata on reuse', () => {
  const original = { ...sample, id: 'old' }
  expect(generation(formValues(original), {})).toEqual(sample)
  expect(generation({ ...formValues(original), seed: '' }, {}).seed).toBeUndefined()
  expect(generation(formValues(sample), { Metal: 'Silver' }).prompt).toBe('Pearl studs, Silver')
})
test('rejects invalid numbers and long combined prompts before sending', () => {
  for (const fields of [
    { seed: '-1' },
    { seed: '4294967296' },
    { steps: '5.5' },
    { strength: '' },
    { strength: '2' },
    { guidanceScale: '16' },
    { prompt: ' ' },
    { prompt: 'a'.repeat(500) },
  ]) {
    expect(() => generation({ ...formValues(sample), ...fields }, { Metal: 'Silver' })).toThrow()
  }
})

test('variation preserves settings, strips result fields and changes even seed zero', () => {
  const design = {
    ...sample,
    id: 'one',
    createdAt: 'today',
    favorite: true,
    imageUrl: 'private',
    mode: 'mock' as const,
  }
  for (const seed of [0, 789, 4294967295]) {
    const next = variation({ ...design, seed })
    expect(next.seed).not.toBe(seed)
    expect({ ...next, seed: 0 }).toEqual(sample)
    expect(next.seed!).toBeWithin(0, 4294967295)
  }
})
test('generation timing uses wall time and explains slow starts', () => {
  expect(generationStatus(1000, 1000).elapsed).toBe('00:00')
  expect(generationStatus(1000, 11000).message).toContain('warming')
  expect(generationStatus(1000, 66000).elapsed).toBe('01:05')
})
