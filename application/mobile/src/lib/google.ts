import { Platform } from 'react-native'
import { auth } from './auth'

const webClientId = process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID
const iosClientId = process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID

async function nativeGoogle() {
  const sdk = await import('@react-native-google-signin/google-signin')
  sdk.GoogleSignin.configure({ webClientId, iosClientId })
  return sdk
}

export async function signInGoogle(path: string) {
  const unavailable = 'Google sign-in is unavailable. Try email instead.'
  if (Platform.OS === 'web') {
    const callbackURL = window.location.origin + path
    const result = await auth.signIn.social({
      provider: 'google',
      callbackURL,
      errorCallbackURL: callbackURL,
    })
    return result.error ? unavailable : undefined
  }
  if (!webClientId || (Platform.OS === 'ios' && !iosClientId))
    return 'Google sign-in is not configured for this build. Use email instead.'
  const { GoogleSignin, isSuccessResponse, isErrorWithCode, statusCodes } = await nativeGoogle()
  try {
    if (Platform.OS === 'android')
      await GoogleSignin.hasPlayServices({ showPlayServicesUpdateDialog: true })
    const response = await GoogleSignin.signIn()
    if (!isSuccessResponse(response)) return
    const token = response.data.idToken
    if (!token) return unavailable
    const result = await auth.signIn.social({ provider: 'google', idToken: { token } })
    if (result.error || !(await auth.getSession()).data) return unavailable
  } catch (error) {
    if (isErrorWithCode(error)) {
      if (error.code === statusCodes.SIGN_IN_CANCELLED) return
      if (error.code === statusCodes.PLAY_SERVICES_NOT_AVAILABLE)
        return 'Update Google Play services and try again.'
    }
    return unavailable
  }
}

export async function clearGoogleAccount() {
  if (Platform.OS === 'web' || !webClientId || (Platform.OS === 'ios' && !iosClientId)) return
  const { GoogleSignin } = await nativeGoogle()
  if (GoogleSignin.hasPreviousSignIn()) await GoogleSignin.signOut()
}
