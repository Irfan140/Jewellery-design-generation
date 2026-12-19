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
test('studio appends only selected options in the same order as the website', () => {
  expect(buildPrompt(' Drops ', { Stone: 'Pearl', Style: 'Hoops' })).toBe('Drops, Hoops, Pearl')
  expect(defaults.seed).toBeUndefined()
})
