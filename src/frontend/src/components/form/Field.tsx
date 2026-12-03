/* ── One labelled input ───────────────────────────────────────────────────
 *
 * Extracted because the label/input/error trio repeats and the class strings
 * are long enough that duplicating them guarantees they drift apart. The DRY
 * line worth drawing in React: repeated STRUCTURE becomes a component;
 * repeated classes alone can just be a constant.
 *
 * Shared by LoginPage and ChangePasswordPage. Styles live in
 * src/styles/form.css; the error look comes from aria-invalid, set below.
 */
import { cn } from '@/lib/utils'

interface FieldProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label: string
  name: string
  error?: string
  /** Shown under the input when there is no error, e.g. password rules. */
  hint?: string
}

export function Field({
  label,
  name,
  error,
  hint,
  className,
  ...inputProps
}: FieldProps) {
  const describedBy = error ? `${name}-error` : hint ? `${name}-hint` : undefined

  return (
    <div className="field">
      {/* htmlFor must match the input's id, or clicking the label does
          nothing and assistive tech cannot pair the two. */}
      <label htmlFor={name} className="field-label">
        {label}
      </label>

      <input
        id={name}
        name={name}
        aria-invalid={Boolean(error)}
        aria-describedby={describedBy}
        className={cn('field-input', className)}
        {...inputProps}
      />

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
