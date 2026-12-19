import { expect, test } from 'bun:test'
import { formValues, generation } from '../src/schemas/studio'
import { defaults } from '../../shared/studio'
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
