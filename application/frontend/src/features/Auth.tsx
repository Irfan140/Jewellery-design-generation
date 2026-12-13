import { Link, Navigate, useSearchParams } from 'react-router-dom'
import { useForm } from 'react-hook-form'
import { z } from 'zod'
import { zodResolver } from '@hookform/resolvers/zod'
import { auth } from '../lib/api'
import { Button } from '../components/ui'
import { useState } from 'react'
import { Eye, EyeOff } from 'lucide-react'
const fields = z.object({
  name: z.string().trim().min(1, 'Enter your name').max(80).optional(),
  email: z.email('Enter a valid email'),
  password: z.string().min(10, 'Use at least 10 characters').max(128),
})
export function Auth({ signup = false }: { signup?: boolean }) {
  const [params] = useSearchParams()
  const next = params.get('next') || ''
  const destination = /^\/(studio|dashboard|history|favourites|profile)(\?|$)/.test(next)
    ? next
    : '/dashboard'
  const { data } = auth.useSession()
  const [show, setShow] = useState(false)
  const [busy, setBusy] = useState(false)
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm({ resolver: zodResolver(fields) })
  if (data) return <Navigate to={destination} replace />
  const error = (message = 'Could not reach the backend. Please try again.') =>
    setError('root', { message })
  async function google() {
    setBusy(true)
    try {
      const result = await auth.signIn.social({
        provider: 'google',
        callbackURL: location.origin + destination,
        errorCallbackURL: location.origin + '/login?failed=1',
      })
      if (result.error) error(result.error.message)
    } catch {
      error()
    } finally {
      setBusy(false)
    }
  }
  return (
    <section className="authPage">
      <div className="authArt" />
      <form
        className="stack"
        onSubmit={handleSubmit(async (input) => {
          try {
            const result = signup
              ? await auth.signUp.email({ ...input, name: input.name! })
              : await auth.signIn.email(input)
            if (result.error) error(result.error.message)
            else location.replace(destination)
          } catch {
            error()
          }
        })}
      >
        <div className="label">JDG Studio</div>
        <h2>{signup ? 'Create account' : 'Welcome back'}</h2>
        <Button type="button" variant="outline" disabled={busy || isSubmitting} onClick={google}>
          <strong>G</strong> Continue with Google
        </Button>
        <div className="or">or use email</div>
        {signup && (
          <label>
            Name
            <input autoComplete="name" {...register('name')} />
            <small>{errors.name?.message}</small>
          </label>
        )}
        <label>
          Email
          <input autoComplete="email" type="email" {...register('email')} />
          <small>{errors.email?.message}</small>
        </label>
        <label>
          Password
          <div className="relative">
            <input
              type={show ? 'text' : 'password'}
              autoComplete={signup ? 'new-password' : 'current-password'}
              {...register('password')}
            />
            <button
              type="button"
              className="absolute right-3 top-5"
              aria-label={show ? 'Hide password' : 'Show password'}
              onClick={() => setShow(!show)}
            >
              {show ? <EyeOff /> : <Eye />}
            </button>
          </div>
          <small>{errors.password?.message}</small>
        </label>
        {(errors.root || params.has('failed')) && (
          <small role="alert">
            {errors.root?.message || 'Google login failed. Start a new sign-in here.'}
          </small>
        )}
        <Button disabled={busy || isSubmitting}>
          {isSubmitting ? 'Please wait…' : signup ? 'Create account' : 'Sign in'}
        </Button>
        <p>
          {signup ? 'Already registered?' : 'New to JDG?'}{' '}
          <Link className="underline" to={(signup ? '/login' : '/signup') + location.search}>
            {signup ? 'Sign in' : 'Create account'}
          </Link>
        </p>
      </form>
    </section>
  )
}
