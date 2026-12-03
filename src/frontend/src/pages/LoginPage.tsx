/**
 * Login screen.
 *
 * Styled with the theme tokens from index.css rather than shadcn components,
 * so a fresh clone of this template RUNS before you have installed anything
 * else. See README for swapping these for shadcn/Base UI components - the
 * logic does not change, only the markup.
 */
import { useNavigate, useLocation } from 'react-router'
import { useAuth } from '@/features/auth/useAuth'
import { useForm } from '@/hooks/useForm'
import { Field } from '@/components/form/Field'
import { PasswordField } from '@/components/form/PasswordField'
import { env } from '@/lib/env'
import { IDENTIFIER, IDENTIFIER_INPUT_TYPE, IDENTIFIER_LABEL } from '@/types/auth'

/** Mirrors LoginCredentials, minus the fields the form does not collect. */
type LoginValues = {
  [K in typeof IDENTIFIER]: string
} & { password: string }

export function LoginPage() {
  const { state, login } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()

  const { values, handleChange, setField } = useForm<LoginValues>({
    [IDENTIFIER]: '',
    password: '',
  } as LoginValues)

  const isSubmitting = state.status === 'authenticating'
  const fieldErrors = state.status === 'error' ? state.errors : {}
  const generalError =
    state.status === 'error' && Object.keys(state.errors).length === 0
      ? state.error
      : null

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    // Without this the browser reloads the page and submits the form the 1998
    // way, destroying all your state including the error you were about to
    // show.
    event.preventDefault()

    try {
      await login({
        [IDENTIFIER]: values[IDENTIFIER],
        password: values.password,
      } as Parameters<typeof login>[0])

      // Back to wherever they were headed before the guard intercepted them.
      // RequireAuth put it in location.state; falling back to '/' covers
      // someone who came to /login directly.
      const from = (location.state as { from?: { pathname: string } } | null)?.from
      navigate(from?.pathname ?? '/', { replace: true })
    } catch {
      // Already recorded in auth state by the reducer; this only prevents an
      // unhandled rejection. Clearing the password is a small courtesy.
      setField('password', '')
    }
  }

  return (
    <div className="bg-muted flex min-h-screen items-center justify-center px-4">
      <div className="w-full max-w-sm">
        <div className="mb-6 text-center">
          <h1 className="text-xl font-semibold">{env.appName}</h1>
          <p className="text-muted-foreground mt-1 text-sm">Sign in to continue</p>
        </div>

        <form onSubmit={handleSubmit} className="bg-card rounded-xl border p-6 shadow-sm">
          {/* One `disabled` on the group beats disabling every control, and
              it also blocks a second Enter press mid-submit. */}
          <fieldset disabled={isSubmitting} className="grid gap-5">
            <Field
              label={IDENTIFIER_LABEL}
              name={IDENTIFIER}
              type={IDENTIFIER_INPUT_TYPE}
              value={values[IDENTIFIER]}
              onChange={handleChange}
              error={fieldErrors[IDENTIFIER]?.[0]}
              autoComplete="username"
              autoFocus
            />

            <PasswordField
              label="Password"
              name="password"
              value={values.password}
              onChange={handleChange}
              error={fieldErrors.password?.[0]}
              autoComplete="current-password"
            />

            {generalError && (
              // role="alert" makes a screen reader announce this when it
              // appears. Without it, the message is invisible to one.
              <p role="alert" className="alert alert-error">
                {generalError}
              </p>
            )}

            <button type="submit" className="btn btn-primary">
              {isSubmitting ? 'Signing in...' : 'Sign in'}
            </button>
          </fieldset>
        </form>
      </div>
    </div>
  )
}
