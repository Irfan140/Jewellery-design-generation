import { createAuthClient } from 'better-auth/react'
import { expoClient } from '@better-auth/expo/client'
import * as SecureStore from 'expo-secure-store'
import { apiOrigin } from './origin'

export const base = apiOrigin(process.env.EXPO_PUBLIC_API_URL, __DEV__)
export const auth = createAuthClient({
  baseURL: base ?? 'https://unconfigured.invalid',
  plugins: [
    expoClient({
      scheme: 'jdgstudio',
      storagePrefix: 'jdg_' + (base ?? '').replace(/[^a-zA-Z0-9._-]/g, '_'),
      storage: SecureStore,
      disableCache: true,
    }),
  ],
})
