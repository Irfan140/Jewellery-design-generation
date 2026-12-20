import { Fragment, useState, type PropsWithChildren } from 'react'
import { Alert, Linking, Modal, StyleSheet, View } from 'react-native'
import { useLocalSearchParams, usePathname } from 'expo-router'
import { Controller, useForm } from 'react-hook-form'
import { z } from 'zod'
import { LogOut, X, LockKeyhole } from 'lucide-react-native'
import { auth, base } from '@/lib/auth'
import { Button, IconButton, Copy, layout, Page } from '@/components/ui'
import { GoogleIcon } from '@/components/GoogleIcon'
import { useTheme } from '@/theme'
import { Field } from '@/components/Field'

import { signInGoogle, clearGoogleAccount } from '@/lib/google'

function Login({ close }: { close: () => void }) {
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
      const message = await signInGoogle(pathname + suffix)
      if (message) fail(message)
    } catch {
      fail()
    } finally {
      wait(false)
    }
  }
  return (
    <Page action={<IconButton icon={X} label="Close sign in" onPress={close} />}>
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
          icon={GoogleIcon}
          title={googleBusy ? 'Connecting…' : 'Sign in with Google'}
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

function PrivacyLinks() {
  function open(path: 'privacy' | 'delete-account') {
    const url = 'https://jdg.irfan.bond/' + path
    Linking.openURL(url).catch(() => Alert.alert('Open this address in your browser', url))
  }
  return (
    <View style={layout.stack}>
      <Button kind="outline" title="Privacy policy" onPress={() => open('privacy')} />
      <Button kind="outline" title="Delete account" onPress={() => open('delete-account')} />
    </View>
  )
}

function SignedOut({ back }: { back: boolean }) {
  const [open, setOpen] = useState(false)
  const path = usePathname()
  const theme = useTheme()
  const message =
    path === '/studio'
      ? 'Sign in to create and save your own designs.'
      : path === '/history'
        ? 'Sign in to revisit your designs and favourites.'
        : path === '/profile'
          ? 'Sign in to view your profile and manage your account.'
          : 'Sign in to view your saved designs.'
  const close = () => setOpen(false)
  return (
    <>
      <Page back={back}>
        <View style={styles.prompt}>
          <View style={[styles.lock, { borderColor: theme.line }]}>
            <LockKeyhole size={26} color={theme.gold} />
          </View>
          <Copy variant="title" style={styles.center}>
            You’re signed out
          </Copy>
          <Copy variant="meta" style={styles.center}>
            {message}
          </Copy>
          <View style={styles.action}>
            <Button title="Sign in" onPress={() => setOpen(true)} />
          </View>
        </View>
        {path === '/profile' && <PrivacyLinks />}
      </Page>
      {open && (
        <Modal animationType="slide" onRequestClose={close}>
          <Login close={close} />
        </Modal>
      )}
    </>
  )
}

const styles = StyleSheet.create({
  prompt: {
    alignSelf: 'center',
    alignItems: 'center',
    width: '100%',
    maxWidth: 360,
    paddingTop: 64,
    gap: 12,
  },
  lock: {
    width: 60,
    height: 60,
    borderRadius: 30,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 8,
  },
  center: { textAlign: 'center' },
  action: { width: '100%', marginTop: 12 },
})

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
  return data ? <Fragment key={data.user.id}>{children}</Fragment> : <SignedOut back={back} />
}

function Account() {
  const { data } = auth.useSession()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(false)
  async function logout() {
    setBusy(true)
    try {
      const result = await auth.signOut()
      setError(Boolean(result.error))
      if (!result.error) await clearGoogleAccount().catch(() => {})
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
      <PrivacyLinks />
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
