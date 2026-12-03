/* ── A password input with a Show / Hide button ───────────────────────────
 *
 * Same label/input/error trio as Field.tsx; the only addition is the toggle,
 * which swaps type="password" for type="text". aria-pressed tells a screen
 * reader whether the password is currently shown.
 *
 * The toggle is type="button" so it never submits the form, and it is a
 * plain sibling of the input - Tab still goes input -> toggle -> next field.
 */
import { useState } from 'react'
import { cn } from '@/lib/utils'

interface PasswordFieldProps extends Omit<
  React.InputHTMLAttributes<HTMLInputElement>,
  'type'
> {
  label: string
  name: string
  error?: string
  hint?: string
}

export function PasswordField({
  label,
  name,
  error,
  hint,
  className,
  ...inputProps
}: PasswordFieldProps) {
  const [visible, setVisible] = useState(false)
  const describedBy = error ? `${name}-error` : hint ? `${name}-hint` : undefined

  return (
    <div className="field">
      <label htmlFor={name} className="field-label">
        {label}
      </label>

      <div className="field-password">
        <input
          id={name}
          name={name}
          type={visible ? 'text' : 'password'}
          aria-invalid={Boolean(error)}
          aria-describedby={describedBy}
          className={cn('field-input', className)}
          {...inputProps}
        />
        <button
          type="button"
          className="field-password-toggle"
          aria-label="Show password"
          aria-pressed={visible}
          onClick={() => setVisible((value) => !value)}
        >
          {visible ? 'Hide' : 'Show'}
        </button>
      </div>

      {error ? (
        <p id={`${name}-error`} className="field-error">
          {error}
        </p>
      ) : (
        hint && (
          <p id={`${name}-hint`} className="field-hint">
            {hint}
          </p>
        )
      )}
    </div>
  )
}
