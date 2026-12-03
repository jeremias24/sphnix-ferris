/**
 * The warehouse at a glance: what needs attention first, then context.
 *
 *   KPI tiles          active items, needs reorder, out of stock, value
 *   Needs reorder      the emptiest items, each with its stock bar
 *   Value by category  where the money sits
 *   Recent activity    the latest wms_activity_logs rows
 *
 * One request (GET /dashboard) for all of it, so the page fills at once
 * instead of four sections popping in one by one. While it loads, every
 * section shows a skeleton the same size as the real thing.
 */
import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import {
  ArrowClockwise,
  ArrowsClockwise,
  CheckCircle,
  ClockCounterClockwise,
  Coins,
  Package,
  PencilSimple,
  Plus,
  Prohibit,
  Trash,
  type Icon,
} from '@phosphor-icons/react'
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/card/Card'
import { EmptyState } from '@/components/empty-state/EmptyState'
import { StatTile, StatTileSkeleton } from '@/components/stat/StatTile'
import { SkeletonText } from '@/components/ui/Skeleton'
import { useAuth } from '@/features/auth/useAuth'
import { getDashboard } from '@/features/dashboard/api'
import { formatCentavos, formatQty } from '@/features/items/format'
import { StockBar } from '@/features/items/StockBar'
import { STOCK_STATUS, stockStatus } from '@/features/items/stock'
import type { ActivityRow, CategoryValue, Dashboard, ReorderRow } from '@/types/dashboard'

type Load =
  | { kind: 'loading' }
  | { kind: 'ready'; data: Dashboard; loadedAt: Date }
  | { kind: 'error'; message: string }

const count = new Intl.NumberFormat('en-PH')
/** ₱1,843,520.75 -> "₱1.84M": a tile has room for a few characters, not 13. */
const compactPeso = new Intl.NumberFormat('en-PH', {
  style: 'currency',
  currency: 'PHP',
  notation: 'compact',
  maximumFractionDigits: 2,
})

export function DashboardPage() {
  const { state } = useAuth()
  const user = state.status === 'authenticated' ? state.user : null
  const [load, setLoad] = useState<Load>({ kind: 'loading' })
  /** Bumped by Refresh. */
  const [reloadKey, setReloadKey] = useState(0)

  useEffect(() => {
    const controller = new AbortController()
    getDashboard(controller.signal)
      .then((data) => setLoad({ kind: 'ready', data, loadedAt: new Date() }))
      .catch((err) => {
        if (controller.signal.aborted) return
        setLoad({
          kind: 'error',
          message: err instanceof Error ? err.message : 'Could not load the dashboard.',
        })
      })
    return () => controller.abort()
  }, [reloadKey])

  const data = load.kind === 'ready' ? load.data : null

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold">
            {greeting()}
            {user ? `, ${user.name}` : ''}
          </h1>
          <p className="text-muted-foreground mt-1 text-sm">
            What needs attention in the warehouse today.
          </p>
        </div>
        <div className="flex items-center gap-3">
          {load.kind === 'ready' && (
            <span className="text-muted-foreground hidden text-xs sm:inline">
              Updated {timeOfDay.format(load.loadedAt)}
            </span>
          )}
          <button
            type="button"
            className="btn btn-outline btn-sm"
            onClick={() => setReloadKey((key) => key + 1)}
            disabled={load.kind === 'loading'}
          >
            <ArrowClockwise aria-hidden />
            Refresh
          </button>
        </div>
      </div>

      {load.kind === 'error' && (
        <p role="alert" className="alert alert-error">
          {load.message}
        </p>
      )}

      {/* aria-busy on the region: one "loading" for a screen reader, not one
          per skeleton. */}
      <section aria-label="Key figures" aria-busy={load.kind === 'loading' || undefined}>
        <div className="stat-grid">
          {data ? (
            <Kpis data={data} />
          ) : (
            Array.from({ length: 4 }, (_, i) => <StatTileSkeleton key={i} />)
          )}
        </div>
      </section>

      <div className="dashboard-grid">
        <Card className="dashboard-span">
          <CardHeader>
            <CardTitle>Needs reorder</CardTitle>
            <CardDescription>
              At or below the reorder point, emptiest first.
            </CardDescription>
            <CardAction>
              <Link to="/items" className="btn btn-outline btn-sm">
                All items
              </Link>
            </CardAction>
          </CardHeader>
          <CardContent aria-busy={!data || undefined}>
            {data ? <ReorderList rows={data.needsReorder} /> : <SkeletonText lines={5} />}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Stock value by category</CardTitle>
            <CardDescription>On hand at standard cost.</CardDescription>
          </CardHeader>
          <CardContent aria-busy={!data || undefined}>
            {data ? <CategoryBars rows={data.byCategory} /> : <SkeletonText lines={4} />}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Recent activity</CardTitle>
            <CardDescription>Changes made here and in the WMS.</CardDescription>
          </CardHeader>
          <CardContent aria-busy={!data || undefined}>
            {data ? (
              <ActivityFeed rows={data.recentActivity} />
            ) : (
              <SkeletonText lines={4} />
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  )
}

/* ── Sections ────────────────────────────────────────────────────────────── */

function Kpis({ data }: { data: Dashboard }) {
  const { activeItems, needsReorder, outOfStock, stockValueCentavos } = data.kpis

  return (
    <>
      <StatTile
        label="Active items"
        value={count.format(activeItems)}
        hint="In the product master"
        icon={Package}
      />
      <StatTile
        label="Needs reorder"
        value={count.format(needsReorder)}
        hint={
          needsReorder ? 'At or below their reorder point' : 'All above reorder point'
        }
        icon={ArrowsClockwise}
        tone={needsReorder ? 'warning' : 'success'}
      />
      <StatTile
        label="Out of stock"
        value={count.format(outOfStock)}
        hint={outOfStock ? 'Nothing on hand' : 'Every item has stock'}
        icon={Prohibit}
        tone={outOfStock ? 'destructive' : 'success'}
      />
      <StatTile
        label="Stock value"
        // Compact on screen; the exact amount on hover and for screen
        // readers, so nothing is lost by shortening it.
        value={
          <span title={formatCentavos(stockValueCentavos)}>
            <span aria-hidden>{compactPeso.format(stockValueCentavos / 100)}</span>
            <span className="sr-only">{formatCentavos(stockValueCentavos)}</span>
          </span>
        }
        hint="Active items, at standard cost"
        icon={Coins}
      />
    </>
  )
}

function ReorderList({ rows }: { rows: ReorderRow[] }) {
  if (rows.length === 0) {
    return (
      <EmptyState
        icon={CheckCircle}
        title="Nothing to reorder"
        description="Every active item is above its reorder point."
      />
    )
  }

  return (
    <ul className="reorder-list">
      {rows.map((row) => {
        const status = STOCK_STATUS[stockStatus(row)]
        const { precision, code } = row.uom
        return (
          <li key={row.id} className="reorder-row">
            <div className="min-w-0">
              <Link to={`/items/${row.id}`} className="data-table-link sku">
                {row.sku}
              </Link>
              <p className="reorder-row-name">{row.name}</p>
            </div>
            <div className="reorder-row-stock">
              <div className="stock-cell-head">
                <span className="qty text-sm">
                  {formatQty(row.onHand, precision)}
                  <span className="text-muted-foreground">
                    {' / '}
                    {formatQty(row.reorderPoint, precision)}
                  </span>{' '}
                  <span className="stock-cell-uom">{code}</span>
                </span>
                <span className={`badge ${status.badge}`}>{status.label}</span>
              </div>
              <StockBar levels={row} precision={precision} uom={code} />
            </div>
            <p className="reorder-row-suggest">
              Order{' '}
              <span className="qty text-foreground">
                {formatQty(row.reorderQty, precision)}
              </span>
            </p>
          </li>
        )
      })}
    </ul>
  )
}

function CategoryBars({ rows }: { rows: CategoryValue[] }) {
  if (rows.length === 0) {
    return <EmptyState title="No categories yet" />
  }

  const max = Math.max(...rows.map((row) => row.valueCentavos))

  return (
    <>
      {max === 0 && (
        <p className="text-muted-foreground mb-3 text-sm">
          No stock on hand yet - values fill in as stock is received.
        </p>
      )}
      {/* A list with the numbers as text, not a canvas chart: the bars are
          the picture, the text is the data, and both are read in order. */}
      <ul className="category-bars">
        {rows.map((row) => (
          <li key={row.name}>
            <div className="category-bars-label">
              <span className="truncate">{row.name}</span>
              <span className="qty">{formatCentavos(row.valueCentavos)}</span>
            </div>
            <div aria-hidden className="category-bars-track">
              <div
                className="category-bars-fill"
                style={{ width: max ? `${(row.valueCentavos / max) * 100}%` : 0 }}
              />
            </div>
            <p className="category-bars-count">
              {count.format(row.items)} {row.items === 1 ? 'item' : 'items'}
            </p>
          </li>
        ))}
      </ul>
    </>
  )
}

const ACTION_ICONS: Record<string, Icon> = {
  created: Plus,
  updated: PencilSimple,
  deleted: Trash,
  restored: ArrowClockwise,
}

function ActivityFeed({ rows }: { rows: ActivityRow[] }) {
  if (rows.length === 0) {
    return <EmptyState icon={ClockCounterClockwise} title="No activity yet" />
  }

  return (
    <ol className="activity-feed">
      {rows.map((row) => {
        const ActionIcon = ACTION_ICONS[row.action] ?? ClockCounterClockwise
        const subject = `${row.subjectType} #${row.subjectId}`
        const when = parseServerTime(row.createdAt)
        return (
          <li key={row.id} className="activity-row" data-action={row.action}>
            <span aria-hidden className="activity-icon">
              <ActionIcon />
            </span>
            <div className="min-w-0">
              <p className="text-sm">
                {/* Deleted items 404 on the view page - no link for those. */}
                {row.subjectType === 'Item' && row.action !== 'deleted' ? (
                  <Link to={`/items/${row.subjectId}`} className="data-table-link">
                    {subject}
                  </Link>
                ) : (
                  <span className="font-medium">{subject}</span>
                )}{' '}
                {row.action}
                {row.userName && (
                  <span className="text-muted-foreground"> by {row.userName}</span>
                )}
              </p>
              {when && (
                <time
                  dateTime={when.toISOString()}
                  title={dateTime.format(when)}
                  className="text-muted-foreground text-xs"
                >
                  {relativeTime(when)}
                </time>
              )}
            </div>
          </li>
        )
      })}
    </ol>
  )
}

/* ── Time helpers ────────────────────────────────────────────────────────── */

const timeOfDay = new Intl.DateTimeFormat('en-PH', { timeStyle: 'short' })
const dateTime = new Intl.DateTimeFormat('en-PH', {
  dateStyle: 'medium',
  timeStyle: 'short',
})
const relative = new Intl.RelativeTimeFormat('en', { numeric: 'auto' })

function greeting(): string {
  const hour = new Date().getHours()
  return hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening'
}

/** "2026-10-19 12:45:52" (server local, same zone as the browser here). */
function parseServerTime(value: string): Date | null {
  const date = new Date(value.replace(' ', 'T'))
  return Number.isNaN(date.getTime()) ? null : date
}

/** "5 minutes ago", "yesterday" - the exact time is in the title. */
function relativeTime(date: Date): string {
  const seconds = Math.round((date.getTime() - Date.now()) / 1000)
  const steps: [Intl.RelativeTimeFormatUnit, number][] = [
    ['second', 60],
    ['minute', 60],
    ['hour', 24],
    ['day', 30],
    ['month', 12],
  ]
  let value = seconds
  for (const [unit, size] of steps) {
    if (Math.abs(value) < size) return relative.format(value, unit)
    value = Math.round(value / size)
  }
  return relative.format(value, 'year')
}
