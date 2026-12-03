/* ── A searchable dropdown ────────────────────────────────────────────────
 *
 * For a list too long to scroll through in a <select> - customers, items,
 * cost centres. Type to filter, arrows to move, Enter to pick, ✕ to clear.
 * For a handful of options, SelectField is simpler and better on a phone.
 *
 *   <ComboboxField
 *     label="Supplier"
 *     name="supplierId"
 *     options={suppliers.map((s) => ({ value: String(s.id), label: s.name }))}
 *     value={values.supplierId}
 *     onValueChange={(id) => setField('supplierId', id)}
 *     error={error('supplierId')}
 *   />
 *
 * Takes and reports a string `value` like SelectField ("" = nothing picked),
 * so form state stays flat. Internally Base UI's Combobox works with the
 * option objects, mapped back and forth here.
 *
 * Filtering is client-side over `options`. Styles: src/styles/combobox.css;
 * the input itself reuses .field-input.
 */
import { Combobox } from '@base-ui/react/combobox'
import { CaretDown, X } from '@phosphor-icons/react'

export interface ComboboxOption {
  value: string
  label: string
}

interface ComboboxFieldProps {
  label: string
  name: string
  options: ComboboxOption[]
  value: string
  onValueChange: (value: string) => void
  placeholder?: string
  emptyMessage?: string
  error?: string
  hint?: string
  disabled?: boolean
  required?: boolean
}

export function ComboboxField({
  label,
  name,
  options,
  value,
  onValueChange,
  placeholder = 'Search...',
  emptyMessage = 'No matches.',
  error,
  hint,
  disabled,
  required,
}: ComboboxFieldProps) {
  const selected = options.find((option) => option.value === value) ?? null
  const describedBy = error ? `${name}-error` : hint ? `${name}-hint` : undefined

  return (
    <div className="field">
      <label htmlFor={name} className="field-label">
        {label}
      </label>

      <Combobox.Root
        items={options}
        value={selected}
        onValueChange={(option) => onValueChange(option?.value ?? '')}
        itemToStringLabel={(option) => option.label}
        isItemEqualToValue={(a, b) => a.value === b.value}
        disabled={disabled}
      >
        <Combobox.InputGroup className="combobox">
          <Combobox.Input
            id={name}
            placeholder={placeholder}
            required={required}
            aria-invalid={Boolean(error)}
            aria-describedby={describedBy}
            className="field-input combobox-input"
          />
          <div className="combobox-buttons">
            <Combobox.Clear className="combobox-button" aria-label="Clear selection">
              <X aria-hidden className="size-3.5" />
            </Combobox.Clear>
            <Combobox.Trigger className="combobox-button" aria-label="Show options">
              <CaretDown aria-hidden className="size-3.5" />
            </Combobox.Trigger>
          </div>
        </Combobox.InputGroup>

        <Combobox.Portal>
          <Combobox.Positioner sideOffset={4} className="combobox-positioner">
            <Combobox.Popup className="combobox-popup">
              {/* Empty stays mounted as a live region; the padding lives on
                  the inner div so it takes no space while there are matches. */}
              <Combobox.Empty>
                <div className="combobox-empty">{emptyMessage}</div>
              </Combobox.Empty>
              <Combobox.List className="combobox-list">
                {(option: ComboboxOption) => (
                  <Combobox.Item
                    key={option.value}
                    value={option}
                    className="combobox-item"
                  >
                    <Combobox.ItemIndicator className="combobox-check">
                      ✓
                    </Combobox.ItemIndicator>
                    <span className="combobox-label">{option.label}</span>
                  </Combobox.Item>
                )}
              </Combobox.List>
            </Combobox.Popup>
          </Combobox.Positioner>
        </Combobox.Portal>
      </Combobox.Root>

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
