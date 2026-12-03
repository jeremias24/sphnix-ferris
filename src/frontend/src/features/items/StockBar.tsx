/**
 * A bullet bar: on-hand quantity against the item's replenishment bands.
 *
 *   <StockBar levels={item} precision={2} uom="PCS" />            table cell
 *   <StockBar levels={item} precision={2} uom="PCS" size="md" />  item view
 *
 *   |▓▓▓▓▓▓▓▓░░░░░░░░│░░░░░░░░░░░░░░░░░░░░░░░░░░|
 *    ^ fill = on hand ^ reorder point       ^ max (or 2x reorder point)
 *   [ below min ][ min..reorder ][ healthy                   ]
 *
 * Picked over a gauge because it packs the value, the target (reorder point)
 * and the bands into one thin line - so it fits in a table row.
 *
 * Accessibility: the track is one role="img" whose label is the whole
 * reading as text ("6 PCS on hand, reorder point 10 - Reorder"). The legend
 * under size="md" is a real <dl>, read normally. The fill colour follows the
 * status, but the status is always also written out (the badge beside it,
 * or the summary).
 *
 * Styles: src/styles/stock-bar.css.
 */
import type { CSSProperties } from 'react'
import { formatQty } from '@/features/items/format'
import { STOCK_STATUS, stockStatus, type StockLevels } from '@/features/items/stock'
import { cn } from '@/lib/utils'

interface StockBarProps {
  levels: StockLevels
  precision?: number
  uom?: string
  size?: 'sm' | 'md'
  className?: string
}

export function StockBar({
  levels,
  precision = 4,
  uom = '',
  size = 'sm',
  className,
}: StockBarProps) {
  const onHand = Math.max(0, Number(levels.onHand))
  const reorder = Number(levels.reorderPoint)
  const min = Number(levels.minStock)
  const max = levels.maxStock === null ? null : Number(levels.maxStock)
  const status = stockStatus(levels)

  // The bar's full width. With no maximum, twice the reorder point gives the
  // healthy band some room; the on-hand quantity always fits.
  const scale = Math.max(max ?? 0, reorder * 2, min * 2, onHand * 1.1, 1)
  const pct = (value: number) => `${Math.min(100, (value / scale) * 100)}%`

  const qty = (value: number) => formatQty(String(value), precision)
  const unit = uom ? ` ${uom}` : ''
  const summary =
    `${qty(onHand)}${unit} on hand` +
    (reorder > 0 ? `, reorder point ${qty(reorder)}` : '') +
    ` - ${STOCK_STATUS[status].label}`

  return (
    <div
      className={cn('stock-bar', `stock-bar-${size}`, className)}
      data-status={status}
      style={
        {
          '--stock-min': pct(min),
          '--stock-reorder': pct(reorder),
          '--stock-fill': pct(onHand),
        } as CSSProperties
      }
    >
      <div role="img" aria-label={summary} className="stock-bar-track">
        <div className="stock-bar-band-low" />
        <div className="stock-bar-band-reorder" />
        <div className="stock-bar-fill" />
        {reorder > 0 && <div className="stock-bar-marker" />}
        {max !== null && max > 0 && (
          <div className="stock-bar-max" style={{ left: pct(max) }} />
        )}
      </div>

      {size === 'md' && (
        <dl className="stock-bar-legend">
          <div>
            <dt>On hand</dt>
            <dd>
              {qty(onHand)}
              {unit}
            </dd>
          </div>
          <div>
            <dt>Minimum</dt>
            <dd>{qty(min)}</dd>
          </div>
          <div>
            <dt>Reorder at</dt>
            <dd>{qty(reorder)}</dd>
          </div>
          <div>
            <dt>Maximum</dt>
            <dd>{max === null ? 'None' : qty(max)}</dd>
          </div>
        </dl>
      )}
    </div>
  )
}
