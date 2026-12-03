/* ── An on/off switch with its label beside it ────────────────────────────
 *
 * For settings that take effect at once ("Email me alerts"). Inside a form
 * that is saved with a button, CheckboxField is usually the clearer choice.
 *
 * Built on Base UI's Switch (@base-ui/react), which renders a <span
 * role="switch"> so it can sit inside the <label> - clicking the text
 * toggles it, same as CheckboxField. Being a span, it does NOT follow a
 * disabled <fieldset>; pass `disabled` yourself while submitting.
 *
 * Styles: .switch in src/styles/form.css, keyed off aria-checked.
 */
import { Switch } from '@base-ui/react/switch'

interface SwitchFieldProps {
  label: string
  name: string
  checked: boolean
  onCheckedChange: (checked: boolean) => void
  hint?: string
  disabled?: boolean
}

export function SwitchField({
  label,
  name,
  checked,
  onCheckedChange,
  hint,
  disabled,
}: SwitchFieldProps) {
  return (
    <div className="field">
      <label className="field-checkbox">
        <Switch.Root
          name={name}
          checked={checked}
          onCheckedChange={(next) => onCheckedChange(next)}
          disabled={disabled}
          className="switch"
        >
          <Switch.Thumb className="switch-thumb" />
        </Switch.Root>
        <span className="field-label">{label}</span>
      </label>
      {hint && <p className="field-hint">{hint}</p>}
    </div>
  )
}
