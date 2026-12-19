import { expect, mock, test } from 'bun:test'

const platform = { OS: 'android' }
const social = mock(async (_request: unknown) => ({ error: null }))
const pick = mock(async () => ({ type: 'success', data: { idToken: 'test-token' } }))
mock.module('react-native', () => ({ Platform: platform }))
mock.module('../src/lib/auth', () => ({
  auth: { signIn: { social }, getSession: async () => ({ data: { user: {} } }) },
}))
mock.module('@react-native-google-signin/google-signin', () => ({
  GoogleSignin: { configure: mock(), hasPlayServices: mock(), signIn: pick },
  isSuccessResponse: (response: { type: string }) => response.type === 'success',
}))
process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID = 'test.apps.googleusercontent.com'
const { signInGoogle } = await import('../src/lib/google')
test('native Google exchanges only the ID token and leaves the gallery route in place', async () => {
  expect(await signInGoogle('/studio?sample=789')).toBeUndefined()
  expect(social).toHaveBeenCalledWith({ provider: 'google', idToken: { token: 'test-token' } })
})
test('dismissing the picker skips the session exchange', async () => {
  social.mockClear()
  pick.mockResolvedValueOnce({ type: 'cancelled', data: { idToken: '' } })
  expect(await signInGoogle('/studio?sample=789')).toBeUndefined()
  expect(social).not.toHaveBeenCalled()
})
