/**
 * The item form itself - fields, loading, submit, server errors - with no
 * page, modal or drawer around it. Whoever hosts it decides that:
 *
 *   ItemFormPage   /items/new, /items/:id/edit       (formMode 'page')
 *   FormShell      modal or drawer over ItemsPage    (formMode 'modal' | 'drawer')
 *
 * It reports back through onSaved / onCancel and never navigates itself, so
 * the same form works in all three.
 *
 * Form values are all STRINGS while editing - an <input type="number">
 * reports a string anyway, and an empty box must stay "" rather than become
 * 0. They are converted once, in toInput(), right before sending.
 *
 * Business rules live on the server and come back as 422 field errors under
 * the right input: duplicate SKU (including deleted items), max stock below
 * min stock, and changing tracking type or base UoM while stock is on hand.
 */
import { useEffect, useState } from 'react'
import { ComboboxField } from '@/components/form/ComboboxField'
import { Field } from '@/components/form/Field'
import { SelectField } from '@/components/form/SelectField'
import { SwitchField } from '@/components/form/SwitchField'
import { TextareaField } from '@/components/form/TextareaField'
import { Tabs } from '@/components/tabs/Tabs'
import { useToast } from '@/components/toast/use-toast'
import { createItem, getItem, getItemOptions, updateItem } from '@/features/items/api'
import { useForm } from '@/hooks/useForm'
import { ApiError } from '@/lib/http'
import type { Item, ItemInput, ItemOptions, TrackingType } from '@/types/item'

interface FormValues {
  sku: string
  name: string
  description: string
  itemCategoryId: string
  baseUomId: string
  trackingType: TrackingType
  reorderPoint: string
  reorderQty: string
  minStock: string
  maxStock: string
  standardCost: string
  weightKg: string
  volumeM3: string
  shelfLifeDays: string
  isActive: boolean
}

const EMPTY: FormValues = {
  sku: '',
  name: '',
  description: '',
  itemCategoryId: '',
  baseUomId: '',
  trackingType: 'none',
  reorderPoint: '0',
  reorderQty: '0',
  minStock: '0',
  maxStock: '',
  standardCost: '0',
  weightKg: '',
  volumeM3: '',
  shelfLifeDays: '',
  isActive: true,
}

/** "" -> null, otherwise a number. Never turns an empty box into 0. */
const num = (value: string) => (value.trim() === '' ? null : Number(value))

/** Drops trailing zeros from the API's "100.0000" so the input shows "100". */
const qty = (value: string | null) => (value === null ? '' : String(Number(value)))

function fromItem(item: Item): FormValues {
  return {
    sku: item.sku,
    name: item.name,
    description: item.description ?? '',
    itemCategoryId: item.itemCategoryId ? String(item.itemCategoryId) : '',
    baseUomId: String(item.baseUomId),
    trackingType: item.trackingType,
    reorderPoint: qty(item.reorderPoint),
    reorderQty: qty(item.reorderQty),
    minStock: qty(item.minStock),
    maxStock: qty(item.maxStock),
    // From centavos, not from the float, so 1.15 does not show as 1.1499...
    standardCost: (item.standardCostCentavos / 100).toFixed(2),
    weightKg: qty(item.weightKg),
    volumeM3: qty(item.volumeM3),
    shelfLifeDays: item.shelfLifeDays === null ? '' : String(item.shelfLifeDays),
    isActive: item.isActive,
  }
}

function toInput(values: FormValues): ItemInput {
  return {
    sku: values.sku,
    name: values.name,
    description: values.description.trim() || null,
    itemCategoryId: num(values.itemCategoryId),
    // null, not Number("") = 0: the server then says "required", not "does not exist".
    baseUomId: num(values.baseUomId),
    trackingType: values.trackingType,
    reorderPoint: num(values.reorderPoint),
    reorderQty: num(values.reorderQty),
    minStock: num(values.minStock),
    maxStock: num(values.maxStock),
    standardCost: num(values.standardCost),
    weightKg: num(values.weightKg),
    volumeM3: num(values.volumeM3),
    shelfLifeDays: num(values.shelfLifeDays),
    isActive: values.isActive,
  }
}

/* ── Tabs ─────────────────────────────────────────────────────────────────
 *
 * One tab per section. TAB_FIELDS says which fields live in which tab, so a
 * 422 can count errors per tab and jump to the first tab that has one - a
 * field error on a tab you are not looking at is otherwise invisible.
 */
type ItemTabValue = 'identity' | 'classification' | 'replenishment' | 'physical'
type ItemTab = { value: ItemTabValue; label: string }

const ITEM_TABS: ItemTab[] = [
  { value: 'identity', label: 'Identity' },
  { value: 'classification', label: 'Classification' },
  { value: 'replenishment', label: 'Replenishment' },
  { value: 'physical', label: 'Physical' },
]

const TAB_FIELDS: Record<ItemTabValue, (keyof FormValues)[]> = {
  identity: ['sku', 'name', 'description'],
  classification: ['itemCategoryId', 'baseUomId', 'trackingType', 'standardCost'],
  replenishment: ['reorderPoint', 'reorderQty', 'minStock', 'maxStock'],
  physical: ['weightKg', 'volumeM3', 'shelfLifeDays', 'isActive'],
}

type Load = { kind: 'loading' } | { kind: 'ready' } | { kind: 'error'; message: string }

type Status =
  | { kind: 'idle' }
  | { kind: 'submitting' }
  | { kind: 'error'; message: string | null; errors: Record<string, string[]> }

interface ItemFormProps {
  /** null = create. */
  itemId: number | null
  onSaved: (item: Item) => void
  onCancel: () => void
}

export function ItemForm({ itemId, onSaved, onCancel }: ItemFormProps) {
  const { values, setValues, setField } = useForm<FormValues>(EMPTY)
  const [options, setOptions] = useState<ItemOptions | null>(null)
  const [load, setLoad] = useState<Load>({ kind: 'loading' })
  const [status, setStatus] = useState<Status>({ kind: 'idle' })
  const [tab, setTab] = useState<ItemTabValue>('identity')
  const toast = useToast()

  useEffect(() => {
    const controller = new AbortController()

    // Options and the item in parallel: the form cannot render a correct
    // dropdown selection until both have arrived.
    Promise.all([
      getItemOptions(controller.signal),
      itemId ? getItem(itemId, controller.signal) : Promise.resolve(null),
    ])
      .then(([opts, item]) => {
        setOptions(opts)
        setValues(item ? fromItem(item) : EMPTY)
        setLoad({ kind: 'ready' })
      })
      .catch((err) => {
        if (controller.signal.aborted) return
        setLoad({
          kind: 'error',
          message:
            err instanceof ApiError && err.status === 404
              ? 'This item does not exist, or has been deleted.'
              : err instanceof Error
                ? err.message
                : 'Could not load the form.',
        })
      })

    return () => controller.abort()
  }, [itemId, setValues])

  /** One handler for input, select and textarea - useForm's is input-only. */
  function handleChange(
    event: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>,
  ) {
    const target = event.target
    const value =
      target instanceof HTMLInputElement && target.type === 'checkbox'
        ? target.checked
        : target.value
    setValues((prev) => ({ ...prev, [target.name]: value }))
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setStatus({ kind: 'submitting' })

    try {
      const input = toInput(values)
      const saved = itemId ? await updateItem(itemId, input) : await createItem(input)
      toast.success(
        itemId ? 'Item updated' : 'Item created',
        `${saved.sku} - ${saved.name}`,
      )
      onSaved(saved)
    } catch (err) {
      if (err instanceof ApiError && err.status === 422) {
        setStatus({ kind: 'error', message: null, errors: err.errors })
        const first = ITEM_TABS.find((t) =>
          TAB_FIELDS[t.value].some((field) => err.errors[field]),
        )
        if (first) setTab(first.value)
      } else {
        setStatus({
          kind: 'error',
          message: err instanceof Error ? err.message : 'Something went wrong.',
          errors: {},
        })
      }
    }
  }

  const errors = status.kind === 'error' ? status.errors : {}
  const error = (field: keyof FormValues) => errors[field]?.[0]

  if (load.kind === 'error') {
    return (
      <div className="space-y-4">
        <p role="alert" className="alert alert-error">
          {load.message}
        </p>
        <button type="button" onClick={onCancel} className="btn btn-outline btn-sm">
          Back to items
        </button>
      </div>
    )
  }

  if (load.kind !== 'ready' || !options) {
    return <p className="text-muted-foreground text-sm">Loading...</p>
  }

  const uomOptions = options.uoms.map((u) => ({
    value: u.id,
    label: `${u.code} - ${u.name}`,
  }))
  const selectedUom = options.uoms.find((u) => String(u.id) === values.baseUomId)
  // Quantity inputs accept as many decimals as the base UoM allows.
  const qtyStep = selectedUom?.precision ? String(10 ** -selectedUom.precision) : '1'

  /** "Identity", plus a count of server errors in that tab's fields. */
  function tabLabel(tab: ItemTab) {
    const count = TAB_FIELDS[tab.value].filter((field) => errors[field]).length
    return (
      <>
        {tab.label}
        {count > 0 && (
          <span className="tabs-error">
            {count}
            <span className="sr-only"> {count === 1 ? 'error' : 'errors'}</span>
          </span>
        )}
      </>
    )
  }

  const panels: Record<ItemTabValue, React.ReactNode> = {
    identity: (
      <div className="form-grid">
        <Field
          label="SKU"
          name="sku"
          value={values.sku}
          onChange={handleChange}
          error={error('sku')}
          hint="Saved in upper case."
          maxLength={60}
          required
          autoFocus={!itemId}
        />
        <Field
          label="Name"
          name="name"
          value={values.name}
          onChange={handleChange}
          error={error('name')}
          maxLength={200}
          required
        />
        <div className="form-span">
          <TextareaField
            label="Description"
            name="description"
            value={values.description}
            onChange={handleChange}
            error={error('description')}
            rows={3}
          />
        </div>
      </div>
    ),
    classification: (
      <div className="form-grid">
        {/* Searchable: the category list grows with the catalogue. Optional,
            so clearing it (✕) sends null, same as the old "No category". */}
        <ComboboxField
          label="Category"
          name="itemCategoryId"
          placeholder="No category"
          options={options.categories.map((c) => ({
            value: String(c.id),
            label: c.name,
          }))}
          value={values.itemCategoryId}
          onValueChange={(id) => setField('itemCategoryId', id)}
          error={error('itemCategoryId')}
        />
        <SelectField
          label="Base unit of measure"
          name="baseUomId"
          placeholder={values.baseUomId ? undefined : 'Choose a unit'}
          options={uomOptions}
          value={values.baseUomId}
          onChange={handleChange}
          error={error('baseUomId')}
          hint={itemId ? 'Locked while the item has stock on hand.' : undefined}
          required
        />
        <SelectField
          label="Tracking"
          name="trackingType"
          options={options.trackingTypes}
          value={values.trackingType}
          onChange={handleChange}
          error={error('trackingType')}
          hint={itemId ? 'Locked while the item has stock on hand.' : undefined}
          required
        />
        <Field
          label="Standard cost (PHP)"
          name="standardCost"
          type="number"
          inputMode="decimal"
          min={0}
          step="0.01"
          value={values.standardCost}
          onChange={handleChange}
          error={error('standardCost')}
        />
      </div>
    ),
    replenishment: (
      <div className="form-grid">
        <Field
          label="Reorder point"
          name="reorderPoint"
          type="number"
          min={0}
          step={qtyStep}
          value={values.reorderPoint}
          onChange={handleChange}
          error={error('reorderPoint')}
        />
        <Field
          label="Reorder quantity"
          name="reorderQty"
          type="number"
          min={0}
          step={qtyStep}
          value={values.reorderQty}
          onChange={handleChange}
          error={error('reorderQty')}
        />
        <Field
          label="Minimum stock"
          name="minStock"
          type="number"
          min={0}
          step={qtyStep}
          value={values.minStock}
          onChange={handleChange}
          error={error('minStock')}
        />
        <Field
          label="Maximum stock"
          name="maxStock"
          type="number"
          min={0}
          step={qtyStep}
          value={values.maxStock}
          onChange={handleChange}
          error={error('maxStock')}
          hint="Leave empty for no maximum."
        />
      </div>
    ),
    physical: (
      <div className="form-grid">
        <Field
          label="Weight (kg)"
          name="weightKg"
          type="number"
          min={0}
          step="0.001"
          value={values.weightKg}
          onChange={handleChange}
          error={error('weightKg')}
        />
        <Field
          label="Volume (m³)"
          name="volumeM3"
          type="number"
          min={0}
          step="0.0001"
          value={values.volumeM3}
          onChange={handleChange}
          error={error('volumeM3')}
        />
        <Field
          label="Shelf life (days)"
          name="shelfLifeDays"
          type="number"
          min={0}
          step="1"
          value={values.shelfLifeDays}
          onChange={handleChange}
          error={error('shelfLifeDays')}
        />
        {/* A Base UI switch is a <span>, so the disabled <fieldset> does not
            reach it - disable it explicitly while saving. */}
        <SwitchField
          label="Active"
          name="isActive"
          checked={values.isActive}
          onCheckedChange={(checked) => setField('isActive', checked)}
          disabled={status.kind === 'submitting'}
          hint="Inactive items stay in history but are hidden from the default list."
        />
      </div>
    ),
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="form">
      <fieldset disabled={status.kind === 'submitting'} className="grid gap-5">
        <Tabs
          value={tab}
          onValueChange={(value) => setTab(value as ItemTabValue)}
          items={ITEM_TABS.map((t) => ({
            value: t.value,
            label: tabLabel(t),
            content: panels[t.value],
          }))}
        />

        {status.kind === 'error' && (
          <p role="alert" className="alert alert-error">
            {status.message ?? 'Please fix the highlighted fields.'}
          </p>
        )}

        <div className="form-actions">
          <button type="button" onClick={onCancel} className="btn btn-outline">
            Cancel
          </button>
          <button type="submit" className="btn btn-primary">
            {status.kind === 'submitting'
              ? 'Saving...'
              : itemId
                ? 'Save changes'
                : 'Create item'}
          </button>
        </div>
      </fieldset>
    </form>
  )
}
