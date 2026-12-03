/**
 * Change password for the signed-in user.
 *
 * State is local, not in AuthProvider: nothing else in the app cares that a
 * password change is in flight, and the user stays the same user afterwards.
 *
 * The backend keeps the current token valid and revokes all others, so a
 * success needs no re-login and no token handling here.
 */
import { useState } from 'react'
import { PasswordField } from '@/components/form/PasswordField'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/card/Card'
import { changePassword } from '@/features/auth/api'
import { useForm } from '@/hooks/useForm'
import { ApiError } from '@/lib/http'
import { PASSWORD_RULES_HINT, type ChangePasswordInput } from '@/types/auth'

const EMPTY: ChangePasswordInput = {
  current_password: '',
  password: '',
  password_confirmation: '',
}

type Status =
  | { kind: 'idle' }
  | { kind: 'submitting' }
  | { kind: 'success' }
  | { kind: 'error'; message: string | null; errors: Record<string, string[]> }

export function ChangePasswordPage() {
  const { values, handleChange, setValues } = useForm<ChangePasswordInput>(EMPTY)
  const [status, setStatus] = useState<Status>({ kind: 'idle' })

  const fieldErrors = status.kind === 'error' ? status.errors : {}

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setStatus({ kind: 'submitting' })

    try {
      await changePassword(values)
      // Clear every field: leaving passwords sitting in the form after a
      // success invites a second accidental submit.
      setValues(EMPTY)
      setStatus({ kind: 'success' })
    } catch (err) {
      if (err instanceof ApiError && err.status === 422) {
        // Field errors go under their inputs; no banner on top of them.
        setStatus({ kind: 'error', message: null, errors: err.errors })
      } else if (err instanceof ApiError && err.status === 429) {
        setStatus({
          kind: 'error',
          message: 'Too many attempts. Wait a minute and try again.',
          errors: {},
        })
      } else {
        setStatus({
          kind: 'error',
          message: err instanceof Error ? err.message : 'Something went wrong.',
          errors: {},
        })
      }
    }
  }

  return (
    <div className="max-w-md space-y-6">
      <h1 className="text-2xl font-semibold">Change password</h1>

      <Card>
        <CardHeader>
          <CardTitle>New password</CardTitle>
          <CardDescription>
            You will stay signed in here. Other devices will be signed out.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit}>
            <fieldset disabled={status.kind === 'submitting'} className="grid gap-5">
              <PasswordField
                label="Current password"
                name="current_password"
                value={values.current_password}
                onChange={handleChange}
                error={fieldErrors.current_password?.[0]}
                autoComplete="current-password"
                required
                autoFocus
              />

              <PasswordField
                label="New password"
                name="password"
                value={values.password}
                onChange={handleChange}
                error={fieldErrors.password?.[0]}
                hint={PASSWORD_RULES_HINT}
                // Tells password managers to offer a generated password and to
                // update the saved one, instead of autofilling the old one.
                autoComplete="new-password"
                minLength={12}
                required
              />

              <PasswordField
                label="Confirm new password"
                name="password_confirmation"
                value={values.password_confirmation}
                onChange={handleChange}
                error={fieldErrors.password_confirmation?.[0]}
                autoComplete="new-password"
                required
              />

              {status.kind === 'error' && status.message && (
                <p role="alert" className="alert alert-error">
                  {status.message}
                </p>
              )}

              {status.kind === 'success' && (
                // role="status" is announced politely, without interrupting.
                <p role="status" className="alert alert-success">
                  Password changed.
                </p>
              )}

              <button type="submit" className="btn btn-primary">
                {status.kind === 'submitting' ? 'Saving...' : 'Change password'}
              </button>
            </fieldset>
          </form>
        </CardContent>
      </Card>
    </div>
  )
}
