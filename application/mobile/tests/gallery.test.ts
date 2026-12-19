import { expect, test } from 'bun:test'
import samples from '../../shared/gallery.json'
import { buildPrompt, defaults } from '../../shared/studio'

test('each gallery entry has selectable artwork and reproducible settings', async () => {
  const source = await Bun.file('src/lib/art.ts').text()
  for (const sample of samples) {
    expect(source).toContain("require('../../../frontend/public" + sample.src + "')")
    expect(await Bun.file('../frontend/public' + sample.src).exists()).toBe(true)
    expect(sample.prompt.trim().length).toBeGreaterThan(0)
    expect(Number.isInteger(sample.seed)).toBe(true)
  }
})
test('selected style replaces conflicts before adding the stone', () => {
  expect(buildPrompt(' Drops ', { Stone: 'Pearl', Style: 'Hoops' })).toBe('Hoops, Pearl')
  expect(defaults.seed).toBeUndefined()
})

test('dropdowns override conflicting gallery attributes without changing other details', () => {
  const source = samples[0].prompt
  const choices = { Metal: 'Silver', Stone: 'Ruby' }
  const expected = 'A pair of silver drop earrings with ruby teardrop beads.'
  expect(buildPrompt(source, choices)).toBe(expected)
  expect(buildPrompt(source + ', Silver, Ruby', choices)).toBe(expected)
  expect(buildPrompt(expected, choices)).toBe(expected)
  expect(buildPrompt(source, { Metal: '', Stone: '' })).toBe(source)
  expect(
    buildPrompt('Rose gold studs with pearls', {
      Style: 'Hoops',
      Metal: 'Platinum',
      Stone: 'Ruby',
    }),
  ).toBe('Platinum hoops with rubies')
  expect(
    buildPrompt('Gold-tone hoop earrings with diamond-shaped frames.', {
      Style: 'Studs',
      Stone: 'Emerald',
    }),
  ).toBe('Gold-tone stud earrings with diamond-shaped frames, Emerald')
  expect(buildPrompt('Silver hoops, Ruby', { Metal: 'Silver', Stone: 'Ruby' })).toBe(
    'Silver hoops, Ruby',
  )
  expect(buildPrompt('Gold earrings with dangling teardrops', { Style: 'Hoops' })).toBe(
    'Gold earrings with dangling teardrops, Hoops',
  )
})
