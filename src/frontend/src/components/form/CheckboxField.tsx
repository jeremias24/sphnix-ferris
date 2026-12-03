/* ── A checkbox with its label beside it ──────────────────────────────────
 *
 * The <input> sits INSIDE the <label>, so clicking the text toggles it
 * without needing an id/htmlFor pair.
 */
interface CheckboxFieldProps extends Omit<
  React.InputHTMLAttributes<HTMLInputElement>,
  'type'
> {
  label: string
  name: string
  hint?: string
}

export function CheckboxField({ label, name, hint, ...inputProps }: CheckboxFieldProps) {
  return (
    <div className="field">
      <label className="field-checkbox">
        <input type="checkbox" name={name} {...inputProps} />
        <span className="field-label">{label}</span>
      </label>
      {hint && <p className="field-hint">{hint}</p>}
    </div>
  )
}
