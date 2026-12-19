import { Platform } from 'react-native'
import { createAuthClient } from 'better-auth/react'
import { expoClient } from '@better-auth/expo/client'
import Constants from 'expo-constants'
import * as SecureStore from 'expo-secure-store'
import { apiOrigin } from './origin'

const scheme = Platform.OS === 'web' ? 'jdgstudio' : Constants.expoConfig?.scheme
if (typeof scheme !== 'string') throw new Error('Missing JDG app scheme')
export const callbackURL = scheme + '://auth-complete'

export const base = apiOrigin(process.env.EXPO_PUBLIC_API_URL, __DEV__)
export const auth = createAuthClient({
  baseURL: base ?? 'https://unconfigured.invalid',
  plugins: [
    expoClient({
      scheme,
      storagePrefix: 'jdg_' + (base ?? '').replace(/[^a-zA-Z0-9._-]/g, '_'),
      storage: SecureStore,
      disableCache: true,
    }),
  ],
})
