import { Fragment, useState, type PropsWithChildren } from 'react'
import { Platform, View } from 'react-native'
import { useLocalSearchParams, usePathname } from 'expo-router'
import { Controller, useForm } from 'react-hook-form'
import { z } from 'zod'
import { LogOut } from 'lucide-react-native'
import { auth, base, callbackURL as nativeCallback } from '@/lib/auth'
import { Button, Copy, layout, Page } from '@/components/ui'
import { Field } from '@/components/Field'

function Login({ back }: { back: boolean }) {
  const [register, toggle] = useState(false)
  const [googleBusy, wait] = useState(false)
  const pathname = usePathname()
  const { sample } = useLocalSearchParams<{ sample?: string }>()
  const {
    control,
    handleSubmit,
    formState: { errors, isSubmitting },
    setError,
    clearErrors,
  } = useForm({
    defaultValues: { name: '', email: '', password: '' },
  })
  const busy = googleBusy || isSubmitting
  function fail(message = 'Could not reach JDG. Check your connection and try again.') {
    setError('root', { message })
  }
  const submit = handleSubmit(async ({ name, email, password }) => {
    if (!z.email().safeParse(email.trim()).success) return fail('Enter a valid email address.')
    if (register && !name.trim()) return fail('Enter your name.')
    if (password.length < 10) return fail('Use at least 10 characters for your password.')
    const credentials = { email: email.trim(), password }
    try {
      const result = register
        ? await auth.signUp.email({ ...credentials, name: name.trim() })
        : await auth.signIn.email(credentials)
      if (result.error) fail(result.error.message || 'Please check your credentials.')
    } catch {
      fail()
    }
  })
  async function google() {
    wait(true)
    clearErrors()
    try {
      const suffix = sample && /^\d+$/.test(sample) ? '?sample=' + sample : ''
      const callbackURL =
        Platform.OS === 'web'
          ? window.location.origin + pathname + suffix
          : nativeCallback
      const result = await auth.signIn.social({
        provider: 'google',
        callbackURL,
        errorCallbackURL: callbackURL,
      })
      if (result.error) fail('Google sign-in is unavailable. Try email instead.')
      else if (Platform.OS !== 'web' && !(await auth.getSession()).data)
        fail('Google sign-in was cancelled or could not be completed.')
    } catch {
      fail()
    } finally {
      wait(false)
    }
  }
  return (
    <Page back={back}>
      <View style={layout.stack}>
        <Copy variant="label">Your workspace</Copy>
        <Copy variant="title">{register ? 'Create an account' : 'Welcome back'}</Copy>
        <Copy variant="meta">Use your JDG account to keep your designs in sync.</Copy>
      </View>
      {register && (
        <Controller
          control={control}
          name="name"
          render={({ field }) => (
            <Field
              label="Name"
              value={field.value}
              onChangeText={field.onChange}
              maxLength={80}
              autoComplete="name"
            />
          )}
        />
      )}
      <Controller
        control={control}
        name="email"
        render={({ field }) => (
          <Field
            label="Email"
            value={field.value}
            onChangeText={field.onChange}
            autoCorrect={false}
            keyboardType="email-address"
            autoCapitalize="none"
            autoComplete="email"
          />
        )}
      />
      <Controller
        control={control}
        name="password"
        render={({ field }) => (
          <Field
            label="Password"
            secureTextEntry
            maxLength={128}
            value={field.value}
            onChangeText={field.onChange}
            autoCapitalize="none"
            autoComplete={register ? 'new-password' : 'current-password'}
            placeholder={register ? 'At least 10 characters' : undefined}
          />
        )}
      />
      {errors.root && (
        <Copy accessibilityRole="alert" variant="error">
          {errors.root.message}
        </Copy>
      )}
      <View style={layout.stack}>
        <Button
          disabled={busy}
          title={isSubmitting ? 'Please wait…' : register ? 'Create account' : 'Sign in'}
          onPress={() => void submit()}
        />
        <Button
          disabled={busy}
          title={googleBusy ? 'Connecting…' : 'Continue with Google'}
          kind="outline"
          onPress={google}
        />
        <Button
          disabled={busy}
          title={register ? 'Already registered? Sign in' : 'New to JDG? Create an account'}
          kind="link"
          onPress={() => {
            clearErrors()
            toggle(!register)
          }}
        />
      </View>
    </Page>
  )
}

export function Private({ children, back = false }: PropsWithChildren<{ back?: boolean }>) {
  const { data, isPending, error, refetch } = auth.useSession()
  if (!base)
    return (
      <Page back={back}>
        <Copy>Set EXPO_PUBLIC_API_URL to the HTTPS backend origin before building JDG.</Copy>
      </Page>
    )
  if (isPending)
    return (
      <Page back={back}>
        <Copy>Checking session…</Copy>
      </Page>
    )
  if (error)
    return (
      <Page back={back}>
        <Copy>Could not reach JDG. Check your connection.</Copy>
        <Button title="Try again" onPress={() => void refetch()} />
      </Page>
    )
  return data ? <Fragment key={data.user.id}>{children}</Fragment> : <Login back={back} />
}

function Account() {
  const { data } = auth.useSession()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(false)
  async function logout() {
    setBusy(true)
    try {
      setError(Boolean((await auth.signOut()).error))
    } catch {
      setError(true)
    } finally {
      setBusy(false)
    }
  }
  return (
    <Page>
      <Copy variant="label">My profile</Copy>
      <View style={layout.stack}>
        <Copy variant="title">{data?.user.name}</Copy>
        <Copy variant="meta">{data?.user.email}</Copy>
      </View>
      <Button
        icon={LogOut}
        kind="outline"
        title={busy ? 'Signing out…' : 'Sign out'}
        onPress={logout}
        disabled={busy}
      />
      {error && <Copy variant="error">Could not sign out. Please try again.</Copy>}
    </Page>
  )
}

export function Profile() {
  return (
    <Private>
      <Account />
    </Private>
  )
}
