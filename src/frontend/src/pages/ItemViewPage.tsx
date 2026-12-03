/**
 * One item, read-only (/items/:id). Reached from the SKU link on ItemsPage.
 *
 * Laid out in the same four sections as the form's tabs, so a field is in
 * the same place whether you are reading or editing it. Each section is a
 * Card holding a DetailList.
 *
 * `formMode` works as on ItemsPage (set in src/app/router.tsx): 'page' links
 * Edit to /items/:id/edit, 'modal' / 'drawer' open ItemForm over this page
 * and reload the item after a save.
 *
 * Deleted items are not shown: the API's show() 404s on them, and the list
 * links only rows that are not deleted.
 */
import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router'
import { ArrowLeft, PencilSimple } from '@phosphor-icons/react'
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardGrid,
  CardHeader,
  CardTitle,
} from '@/components/card/Card'
import { DetailList } from '@/components/detail-list/DetailList'
import { FormShell } from '@/components/form-shell/FormShell'
import { DEFAULT_FORM_MODE, type FormMode } from '@/components/form-shell/form-mode'
import { Tooltip } from '@/components/tooltip/Tooltip'
import { SkeletonText } from '@/components/ui/Skeleton'
import { ItemForm } from '@/features/items/ItemForm'
import { getItem } from '@/features/items/api'
import { StockBar } from '@/features/items/StockBar'
import { STOCK_STATUS, stockStatus } from '@/features/items/stock'
import {
  formatCentavos,
  formatDateTime,
  formatQty,
  TRACKING_LABELS,
} from '@/features/items/format'
import { ApiError } from '@/lib/http'
import type { Item } from '@/types/item'

type Load =
  { kind: 'loading' } | { kind: 'ready'; item: Item } | { kind: 'error'; message: string }

export function ItemViewPage({ formMode = DEFAULT_FORM_MODE }: { formMode?: FormMode }) {
  const { id } = useParams()
  const itemId = Number(id)
  const [load, setLoad] = useState<Load>({ kind: 'loading' })
  const [editing, setEditing] = useState(false)
  /** Bumped after a save, to refetch the item. */
  const [reloadKey, setReloadKey] = useState(0)

  useEffect(() => {
    const controller = new AbortController()

    getItem(itemId, controller.signal)
      .then((item) => setLoad({ kind: 'ready', item }))
      .catch((err) => {
        if (controller.signal.aborted) return
        setLoad({
          kind: 'error',
          message:
            err instanceof ApiError && err.status === 404
              ? 'This item does not exist, or has been deleted.'
              : err instanceof Error
                ? err.message
                : 'Could not load the item.',
        })
      })

    return () => controller.abort()
  }, [itemId, reloadKey])

  if (load.kind === 'error') {
    return (
      <div className="max-w-3xl space-y-4">
        <p role="alert" className="alert alert-error">
          {load.message}
        </p>
        <Link to="/items" className="btn btn-outline btn-sm">
          Back to items
        </Link>
      </div>
    )
  }

  if (load.kind === 'loading') {
    return (
      <div aria-busy className="max-w-3xl space-y-6">
        <SkeletonText lines={4} />
      </div>
    )
  }

  const { item } = load
  const precision = item.baseUom.precision
  // null stays null, so DetailList shows its dash instead of formatQty's "-".
  const qty = (value: string | null) =>
    value === null ? null : formatQty(value, precision)

  return (
    <div className="max-w-5xl space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <Link to="/items" className="back-link">
            <ArrowLeft aria-hidden />
            Items
          </Link>
          <h1 className="mt-1 text-2xl font-semibold break-words">
            <span className="sku">{item.sku}</span> - {item.name}
          </h1>
        </div>

        {/* The button says what it does; the tooltip says which item and how
            it opens - extra context only, so nothing is lost on touch. */}
        <Tooltip
          content={`Edit ${item.sku} - ${item.name}${formMode === 'page' ? '' : ' without leaving this page'}`}
          side="bottom"
        >
          {formMode === 'page' ? (
            <Link to={`/items/${item.id}/edit`} className="btn btn-primary">
              <PencilSimple aria-hidden />
              Edit
            </Link>
          ) : (
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => setEditing(true)}
            >
              <PencilSimple aria-hidden />
              Edit
            </button>
          )}
        </Tooltip>
      </div>

      {item.onHand !== undefined && <StockCard item={{ ...item, onHand: item.onHand }} />}

      <CardGrid minCardWidth="22rem">
        <Section
          title="Identity"
          items={[
            { label: 'SKU', value: item.sku },
            { label: 'Name', value: item.name },
            { label: 'Description', value: item.description },
            {
              label: 'Status',
              value: item.isActive ? (
                <span className="badge badge-success">Active</span>
              ) : (
                <span className="badge badge-muted">Inactive</span>
              ),
            },
          ]}
        />
        <Section
          title="Classification"
          items={[
            { label: 'Category', value: item.category?.name },
            { label: 'Base unit', value: `${item.baseUom.code} - ${item.baseUom.name}` },
            { label: 'Tracking', value: TRACKING_LABELS[item.trackingType] },
            { label: 'Standard cost', value: formatCentavos(item.standardCostCentavos) },
          ]}
        />
        <Section
          title="Replenishment"
          items={[
            { label: 'Reorder point', value: qty(item.reorderPoint) },
            { label: 'Reorder quantity', value: qty(item.reorderQty) },
            { label: 'Minimum stock', value: qty(item.minStock) },
            { label: 'Maximum stock', value: qty(item.maxStock) ?? 'No maximum' },
          ]}
        />
        <Section
          title="Physical"
          items={[
            {
              label: 'Weight',
              value: item.weightKg && `${formatQty(item.weightKg, 3)} kg`,
            },
            {
              label: 'Volume',
              value: item.volumeM3 && `${formatQty(item.volumeM3, 4)} m³`,
            },
            {
              label: 'Shelf life',
              value: item.shelfLifeDays === null ? null : `${item.shelfLifeDays} days`,
            },
          ]}
        />
        <Section
          title="Record"
          items={[
            { label: 'Created', value: formatDateTime(item.createdAt) },
            { label: 'Last updated', value: formatDateTime(item.updatedAt) },
          ]}
        />
      </CardGrid>

      {formMode !== 'page' && (
        <FormShell
          variant={formMode}
          open={editing}
          title="Edit item"
          onClose={() => setEditing(false)}
        >
          <ItemForm
            itemId={item.id}
            onSaved={() => {
              setEditing(false)
              setReloadKey((key) => key + 1)
            }}
            onCancel={() => setEditing(false)}
          />
        </FormShell>
      )}
    </div>
  )
}

/** On hand against the replenishment levels - the first thing asked of an item. */
function StockCard({ item }: { item: Item & { onHand: string } }) {
  const status = STOCK_STATUS[stockStatus(item)]

  return (
    <Card>
      <CardHeader>
        <CardTitle>Stock on hand</CardTitle>
        <CardDescription>All locations and lots, in {item.baseUom.name}.</CardDescription>
        <CardAction>
          <span className={`badge ${status.badge}`}>{status.label}</span>
        </CardAction>
      </CardHeader>
      <CardContent>
        <StockBar
          levels={item}
          precision={item.baseUom.precision}
          uom={item.baseUom.code}
          size="md"
        />
      </CardContent>
    </Card>
  )
}

function Section({
  title,
  items,
}: {
  title: string
  items: React.ComponentProps<typeof DetailList>['items']
}) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>{title}</CardTitle>
      </CardHeader>
      <CardContent>
        <DetailList items={items} />
      </CardContent>
    </Card>
  )
}
