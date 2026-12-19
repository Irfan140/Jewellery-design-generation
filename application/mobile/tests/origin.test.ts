import { expect, test } from 'bun:test'
import { apiOrigin } from '../src/lib/origin'
import { redirectSystemPath } from '../src/app/+native-intent'
test('native callback never enters navigation state', () => {
  expect(redirectSystemPath({ path: 'jdgstudio://auth-complete?cookie=test' })).toBeNull()
  expect(redirectSystemPath({ path: 'jdgstudio://gallery' })).toBe('jdgstudio://gallery')
})
test('require a public HTTPS origin for builds and permit local development', () => {
  expect(apiOrigin(undefined, true)).toBe('http://localhost:4100')
  expect(apiOrigin('http://10.0.2.2:4100', true)).toBe('http://10.0.2.2:4100')
  expect(apiOrigin('https://api.example.com/', false)).toBe('https://api.example.com')
  for (const invalid of [
    undefined,
    'http://localhost:4100',
    'https://a.test/api',
    'https://a.test?query',
    'https://name@a.test',
    'file:///',
  ]) {
    expect(apiOrigin(invalid, false)).toBeNull()
  }
})
