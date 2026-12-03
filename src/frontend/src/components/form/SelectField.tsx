/* ── One labelled <select> ────────────────────────────────────────────────
 *
 * Same label/control/error trio as Field.tsx, for a dropdown. Reuses
 * .field-input so selects and inputs look the same (src/styles/form.css).
 */
import { cn } from '@/lib/utils'

interface SelectFieldProps extends React.SelectHTMLAttributes<HTMLSelectElement> {
  label: string
  name: string
  error?: string
  hint?: string
  options: { value: string | number; label: string }[]
  /** First, empty option, e.g. "No category". Omit to force a choice. */
  placeholder?: string
}

export function SelectField({
  label,
  name,
  error,
  hint,
  options,
  placeholder,
  className,
  ...selectProps
}: SelectFieldProps) {
  const describedBy = error ? `${name}-error` : hint ? `${name}-hint` : undefined

  return (
    <div className="field">
      <label htmlFor={name} className="field-label">
        {label}
      </label>

      <select
        id={name}
        name={name}
        aria-invalid={Boolean(error)}
        aria-describedby={describedBy}
        className={cn('field-input', className)}
        {...selectProps}
      >
        {placeholder !== undefined && <option value="">{placeholder}</option>}
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>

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
