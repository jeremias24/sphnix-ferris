/* ── One labelled <textarea> ──────────────────────────────────────────────
 *
 * Same label/control/error trio as Field.tsx, for multi-line text.
 */
import { cn } from '@/lib/utils'

interface TextareaFieldProps extends React.TextareaHTMLAttributes<HTMLTextAreaElement> {
  label: string
  name: string
  error?: string
}

export function TextareaField({
  label,
  name,
  error,
  className,
  ...textareaProps
}: TextareaFieldProps) {
  return (
    <div className="field">
      <label htmlFor={name} className="field-label">
        {label}
      </label>

      <textarea
        id={name}
        name={name}
        aria-invalid={Boolean(error)}
        aria-describedby={error ? `${name}-error` : undefined}
        className={cn('field-input', className)}
        {...textareaProps}
      />

      {error && (
        <p id={`${name}-error`} className="field-error">
          {error}
        </p>
      )}
    </div>
  )
}
