/**
 * Items list (sphnix_wms), with search, filters, delete and restore.
 *
 * Filtering happens ON THE SERVER: search, category and status go into the
 * query string, and DataTable only sorts and pages what came back. Its own
 * search box is turned off, because it would search just the loaded rows
 * and disagree with the server.
 *
 * One request loads up to PER_PAGE rows (the API's maximum). Past that the
 * page says so and asks for a narrower search, rather than silently showing
 * a partial list.
 *
 * `formMode` picks how New / Edit open - set it in src/app/router.tsx:
 *
 *   'page'    navigates to /items/new or /items/:id/edit (ItemFormPage)
 *   'modal'   opens a dialog over this list
 *   'drawer'  opens a side panel over this list
 *
 * In modal/drawer mode the open form lives in the URL (?form=new, ?form=4),
 * so Back closes it, a refresh reopens it and a link to it can be shared.
 * The search does too (?q=drill) - the command palette's "Search items for"
 * lands here through it.
 *
 * Barcode scanners type the code and press Enter. Enter on an exact SKU
 * opens that item, so scan-to-open needs no extra click.
 */
import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router'
import {
  ArrowCounterClockwise,
  Eye,
  Funnel,
  PencilSimple,
  Plus,
  Trash,
} from '@phosphor-icons/react'
import { ActionMenu } from '@/components/action-menu/ActionMenu'
import { DataTable } from '@/components/data-table/DataTable'
import { DensityToggle } from '@/components/data-table/DensityToggle'
import { EmptyState } from '@/components/empty-state/EmptyState'
import { createTableColumnHelper } from '@/components/data-table/table-features'
import { SelectField } from '@/components/form/SelectField'
import { Field } from '@/components/form/Field'
import { ConfirmDialog } from '@/components/confirm-dialog/ConfirmDialog'
import { FormShell } from '@/components/form-shell/FormShell'
import { DEFAULT_FORM_MODE, type FormMode } from '@/components/form-shell/form-mode'
import { Popover } from '@/components/popover/Popover'
import { useToast } from '@/components/toast/use-toast'
import { ItemForm } from '@/features/items/ItemForm'
import { StockBar } from '@/features/items/StockBar'
import { STOCK_STATUS, stockStatus } from '@/features/items/stock'
import { deleteItem, getItemOptions, listItems, restoreItem } from '@/features/items/api'
import { formatCentavos, formatQty, TRACKING_LABELS } from '@/features/items/format'
import { ApiError } from '@/lib/http'
import type { Item, ItemListParams, ItemOptions } from '@/types/item'

const PER_PAGE = 100

const columnHelper = createTableColumnHelper<Item>()

type StatusFilter = 'active' | 'inactive' | 'all' | 'deleted'

const STATUS_OPTIONS: { value: StatusFilter; label: string }[] = [
  { value: 'active', label: 'Active' },
  { value: 'inactive', label: 'Inactive' },
  { value: 'all', label: 'All (not deleted)' },
  { value: 'deleted', label: 'Deleted' },
]

const STATUS_PARAMS: Record<StatusFilter, ItemListParams> = {
  active: { active: 1 },
  inactive: { active: 0 },
  all: {},
  deleted: { trashed: 'only' },
}

type Load =
  | { kind: 'loading' }
  | { kind: 'ready'; items: Item[]; total: number }
  | { kind: 'error'; message: string }

/** Which form is open in modal/drawer mode, read from ?form=. */
function parseFormParam(value: string | null): 'new' | number | null {
  if (value === 'new') return 'new'
  const id = Number(value)
  return value && Number.isInteger(id) && id > 0 ? id : null
}

export function ItemsPage({ formMode = DEFAULT_FORM_MODE }: { formMode?: FormMode }) {
  const [searchParams, setSearchParams] = useSearchParams()
  const openForm = formMode === 'page' ? null : parseFormParam(searchParams.get('form'))

  // The form to RENDER, which outlives `openForm` by one close animation:
  // ?form= is gone the moment Close is pressed, but the dialog keeps
  // animating out for ~200ms and must keep showing the same form meanwhile,
  // not flash to an empty "New item". Adjusting state during render (not in
  // an effect) is React's documented pattern for this.
  const [shownForm, setShownForm] = useState(openForm)
  if (openForm !== null && openForm !== shownForm) setShownForm(openForm)
  const navigate = useNavigate()
  // The SETTLED search lives in the URL (?q=) - it is what the list
  // fetches. `search` is the box, which runs ahead of it while typing.
  const debouncedSearch = searchParams.get('q') ?? ''
  const [search, setSearch] = useState(debouncedSearch)
  // When ?q= changes from outside (the palette, Back), the box follows -
  // adjusted during render, like shownForm above. Not when it is just our
  // own debounce catching up, or a trailing space being typed would vanish.
  const [seenSearch, setSeenSearch] = useState(debouncedSearch)
  if (debouncedSearch !== seenSearch) {
    setSeenSearch(debouncedSearch)
    if (debouncedSearch !== search.trim()) setSearch(debouncedSearch)
  }
  const [categoryId, setCategoryId] = useState('')
  const [status, setStatus] = useState<StatusFilter>('active')
  const [categories, setCategories] = useState<ItemOptions['categories']>([])
  const [load, setLoad] = useState<Load>({ kind: 'loading' })
  /** Bumped to refetch after a delete/restore, without touching the filters. */
  const [reloadKey, setReloadKey] = useState(0)
  const toast = useToast()

  /** Where New / Edit go. One <Link> for every mode - only the target differs. */
  const formLink = useCallback(
    (target: 'new' | number) =>
      formMode === 'page'
        ? target === 'new'
          ? '/items/new'
          : `/items/${target}/edit`
        : // Search only: stays on /items, so the list underneath is kept.
          { search: `?form=${target}` },
    [formMode],
  )

  const closeForm = useCallback(() => {
    // replace: closing should not add a history entry that Back would
    // then "reopen".
    setSearchParams(
      (prev) => {
        prev.delete('form')
        return prev
      },
      { replace: true },
    )
  }, [setSearchParams])

  const handleSaved = useCallback(() => {
    // The "saved" toast comes from ItemForm itself, so page mode gets it too.
    closeForm()
    setReloadKey((key) => key + 1)
  }, [closeForm])

  /** Settle a search into ?q=. replace: typing must not fill the history. */
  const settleSearch = useCallback(
    (value: string) => {
      if (value === debouncedSearch) return
      setSearchParams(
        (prev) => {
          if (value) prev.set('q', value)
          else prev.delete('q')
          return prev
        },
        { replace: true },
      )
    },
    [debouncedSearch, setSearchParams],
  )

  // Wait for a pause in typing, so each keystroke is not a request.
  useEffect(() => {
    const timer = setTimeout(() => settleSearch(search.trim()), 300)
    return () => clearTimeout(timer)
  }, [search, settleSearch])

  /** Enter in the search box: open an exact SKU match, else search now. */
  async function handleSearchEnter() {
    const code = search.trim()
    if (!code) return
    settleSearch(code)
    try {
      const page = await listItems({ search: code, per_page: 5 })
      const hit = page.data.find(
        (item) => !item.deletedAt && item.sku.toLowerCase() === code.toLowerCase(),
      )
      if (hit) navigate(`/items/${hit.id}`)
    } catch {
      // The list request shows its own error; nothing extra to say here.
    }
  }

  useEffect(() => {
    const controller = new AbortController()
    getItemOptions(controller.signal)
      .then((options) => setCategories(options.categories))
      // The category filter is optional; the list still works without it.
      .catch(() => {})
    return () => controller.abort()
  }, [])

  useEffect(() => {
    // Aborting the previous request matters: without it a slow response
    // for "dri" can land AFTER the one for "drill" and overwrite it.
    // A refetch keeps the current rows on screen until the new ones land,
    // instead of flashing "Loading..." on every keystroke.
    const controller = new AbortController()

    listItems(
      {
        search: debouncedSearch,
        item_category_id: categoryId ? Number(categoryId) : undefined,
        per_page: PER_PAGE,
        ...STATUS_PARAMS[status],
      },
      controller.signal,
    )
      .then((page) =>
        setLoad({ kind: 'ready', items: page.data, total: page.meta.total }),
      )
      .catch((err) => {
        if (controller.signal.aborted) return
        setLoad({
          kind: 'error',
          message: err instanceof Error ? err.message : 'Could not load items.',
        })
      })

    return () => controller.abort()
  }, [debouncedSearch, categoryId, status, reloadKey])

  /* The item stays set after closing, so the dialog text does not blank out
     during its exit animation - only `open` flips. */
  const [deleteTarget, setDeleteTarget] = useState<{ item: Item; open: boolean } | null>(
    null,
  )
  const askDelete = useCallback((item: Item) => setDeleteTarget({ item, open: true }), [])

  const handleDelete = useCallback(
    async (item: Item) => {
      try {
        await deleteItem(item.id)
        toast.success('Item deleted', `${item.sku} - ${item.name}`)
        setReloadKey((key) => key + 1)
      } catch (err) {
        // 422 = still has stock on hand; the server's message says so.
        toast.error('Delete failed', err instanceof ApiError ? err.message : undefined)
      }
    },
    [toast],
  )

  const handleRestore = useCallback(
    async (item: Item) => {
      try {
        await restoreItem(item.id)
        toast.success('Item restored', `${item.sku} - ${item.name}`)
        setReloadKey((key) => key + 1)
      } catch (err) {
        toast.error('Restore failed', err instanceof ApiError ? err.message : undefined)
      }
    },
    [toast],
  )

  // Memoised: a new columns array each render makes the table rebuild every
  // render (see DataTable.tsx).
  const columns = useMemo(
    () => [
      // First column, so the actions sit in the same place on every row
      // however wide the table scrolls.
      columnHelper.display({
        id: 'actions',
        header: () => <span className="sr-only">Actions</span>,
        cell: (info) => {
          const item = info.row.original
          return (
            <ActionMenu
              label={`Actions for ${item.sku}`}
              items={
                item.deletedAt
                  ? // View/Edit would 404: the API hides deleted items.
                    [
                      {
                        label: 'Restore',
                        onSelect: () => handleRestore(item),
                        icon: ArrowCounterClockwise,
                      },
                    ]
                  : [
                      { label: 'View', to: `/items/${item.id}`, icon: Eye },
                      { label: 'Edit', to: formLink(item.id), icon: PencilSimple },
                      { type: 'separator' },
                      {
                        label: 'Delete',
                        onSelect: () => askDelete(item),
                        tone: 'danger',
                        icon: Trash,
                      },
                    ]
              }
            />
          )
        },
      }),
      columnHelper.accessor('sku', {
        header: 'SKU',
        // Deleted rows get no link: the API 404s on a deleted item.
        cell: (info) =>
          info.row.original.deletedAt ? (
            <span className="sku font-medium">{info.getValue()}</span>
          ) : (
            <Link to={`/items/${info.row.original.id}`} className="data-table-link sku">
              {info.getValue()}
            </Link>
          ),
      }),
      columnHelper.accessor('name', {
        header: 'Name',
        cell: (info) => (
          <div>
            <div>{info.getValue()}</div>
            <div className="data-table-subtext">
              {info.row.original.category?.name ?? 'No category'}
            </div>
          </div>
        ),
      }),
      columnHelper.accessor((item) => item.baseUom.code, { id: 'uom', header: 'UoM' }),
      columnHelper.accessor('trackingType', {
        header: 'Tracking',
        cell: (info) => TRACKING_LABELS[info.getValue()],
      }),
      // Sorts by quantity; shows it against the reorder point and bands.
      columnHelper.accessor((item) => Number(item.onHand ?? 0), {
        id: 'onHand',
        header: 'Stock',
        cell: (info) => <StockCell item={info.row.original} />,
      }),
      columnHelper.accessor('standardCostCentavos', {
        header: 'Std cost',
        cell: (info) => (
          <div className="data-table-num">{formatCentavos(info.getValue())}</div>
        ),
      }),
      columnHelper.accessor('isActive', {
        header: 'Status',
        cell: (info) => <StatusBadge item={info.row.original} />,
      }),
    ],
    [askDelete, handleRestore, formLink],
  )

  /** Any filter away from the default view - decides which empty state shows. */
  const filtered = search.trim() !== '' || categoryId !== '' || status !== 'active'

  /** Filters inside the popover that differ from the default view. */
  const filterCount = (categoryId !== '' ? 1 : 0) + (status !== 'active' ? 1 : 0)

  /** Popover's Reset: category and status only - the search stays. */
  function resetFilters() {
    setCategoryId('')
    setStatus('active')
  }

  function clearFilters() {
    setSearch('')
    // Skip the 300ms debounce: the filters are being reset, not typed.
    settleSearch('')
    setCategoryId('')
    setStatus('active')
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold">Items</h1>
          <p className="text-muted-foreground mt-1 text-sm">
            Product master from the WMS.
          </p>
        </div>
        <Link to={formLink('new')} className="btn btn-primary">
          <Plus aria-hidden weight="bold" />
          New item
        </Link>
      </div>

      <div className="data-table-toolbar">
        <Field
          label="Search"
          name="search"
          type="search"
          placeholder="Scan or type a SKU, name..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault()
              void handleSearchEnter()
            }
          }}
          autoComplete="off"
          enterKeyHint="search"
        />
        {/* Category and Status live in a popover: search is used most, so it
            keeps the room, and the toolbar stays one line on a phone. */}
        <Popover
          title="Filter items"
          trigger={
            <button type="button" className="btn btn-outline min-w-0 flex-none">
              <Funnel aria-hidden />
              Filters
              {filterCount > 0 && (
                <span className="badge badge-muted">
                  {filterCount}
                  <span className="sr-only"> active</span>
                </span>
              )}
            </button>
          }
          align="end"
        >
          <SelectField
            label="Category"
            name="category"
            placeholder="All categories"
            options={categories.map((c) => ({ value: c.id, label: c.name }))}
            value={categoryId}
            onChange={(e) => setCategoryId(e.target.value)}
          />
          <SelectField
            label="Status"
            name="status"
            options={STATUS_OPTIONS}
            value={status}
            onChange={(e) => setStatus(e.target.value as StatusFilter)}
          />
          <button
            type="button"
            className="btn btn-outline btn-sm"
            onClick={resetFilters}
            disabled={filterCount === 0}
          >
            Reset filters
          </button>
        </Popover>
        <DensityToggle className="data-table-toolbar-end" />
      </div>

      {load.kind === 'error' ? (
        <p role="alert" className="alert alert-error">
          {load.message}
        </p>
      ) : (
        <>
          <DataTable
            columns={columns}
            data={load.kind === 'ready' ? load.items : EMPTY}
            isLoading={load.kind === 'loading'}
            emptyMessage={
              filtered ? (
                <EmptyState
                  title="No items match these filters"
                  description="Try a different search, or clear the filters."
                  action={
                    <button
                      type="button"
                      className="btn btn-outline btn-sm"
                      onClick={clearFilters}
                    >
                      Clear filters
                    </button>
                  }
                />
              ) : (
                <EmptyState
                  title="No active items"
                  description="Add an item, or switch Status to see inactive and deleted ones."
                  action={
                    <Link to={formLink('new')} className="btn btn-primary btn-sm">
                      <Plus aria-hidden weight="bold" />
                      New item
                    </Link>
                  }
                />
              )
            }
            searchable={false}
            pageSize={25}
          />
          {load.kind === 'ready' && load.total > load.items.length && (
            <p className="data-table-note">
              Showing the first {load.items.length} of {load.total} items. Narrow the
              search to see the rest.
            </p>
          )}
        </>
      )}

      <ConfirmDialog
        open={deleteTarget?.open ?? false}
        tone="danger"
        title="Delete item?"
        description={
          deleteTarget && (
            <>
              <strong className="text-foreground">
                {deleteTarget.item.sku} - {deleteTarget.item.name}
              </strong>{' '}
              will be removed from the list. You can restore it later from the Deleted
              filter.
            </>
          )
        }
        confirmLabel="Delete"
        pendingLabel="Deleting..."
        onConfirm={() => (deleteTarget ? handleDelete(deleteTarget.item) : undefined)}
        onClose={() => setDeleteTarget((t) => t && { ...t, open: false })}
      />

      {formMode !== 'page' && (
        <FormShell
          variant={formMode}
          open={openForm !== null}
          title={shownForm === 'new' ? 'New item' : 'Edit item'}
          onClose={closeForm}
        >
          {/* key: switching from one item to another while open must start
              a fresh form, not keep the previous item's typed values. */}
          <ItemForm
            key={shownForm ?? 'none'}
            itemId={typeof shownForm === 'number' ? shownForm : null}
            onSaved={handleSaved}
            onCancel={closeForm}
          />
        </FormShell>
      )}
    </div>
  )
}

/** Stable empty array - see the infinite-render note in DataTable.tsx. */
const EMPTY: Item[] = []

/** Quantity, status (only when it needs attention) and the bullet bar. */
function StockCell({ item }: { item: Item }) {
  if (item.onHand === undefined) return null
  const levels = { ...item, onHand: item.onHand }
  const status = stockStatus(levels)
  const { precision, code } = item.baseUom

  return (
    <div className="stock-cell">
      <div className="stock-cell-head">
        <span className="qty">
          {formatQty(item.onHand, precision)}{' '}
          <span className="stock-cell-uom">{code}</span>
        </span>
        {status !== 'ok' && (
          <span className={`badge ${STOCK_STATUS[status].badge}`}>
            {STOCK_STATUS[status].label}
          </span>
        )}
      </div>
      <StockBar levels={levels} precision={precision} uom={code} />
    </div>
  )
}

function StatusBadge({ item }: { item: Item }) {
  if (item.deletedAt) return <span className="badge badge-destructive">Deleted</span>
  return item.isActive ? (
    <span className="badge badge-success">Active</span>
  ) : (
    <span className="badge badge-muted">Inactive</span>
  )
}
