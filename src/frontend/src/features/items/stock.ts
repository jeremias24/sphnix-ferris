/**
 * Where an item's on-hand quantity sits against its replenishment levels.
 * One definition, used by the table, the item view and the dashboard, so
 * they never disagree about what "low" means.
 *
 *   out       nothing on hand
 *   low       below minimum stock
 *   reorder   at or below the reorder point
 *   ok        above the reorder point
 *   over      above maximum stock (when one is set)
 *
 * Quantities arrive as strings (see types/item.ts). Converting to Number is
 * fine here: this only compares and scales for display.
 */

export type StockStatus = 'out' | 'low' | 'reorder' | 'ok' | 'over'

export interface StockLevels {
  onHand: string
  reorderPoint: string
  minStock: string
  maxStock: string | null
}

export function stockStatus(levels: StockLevels): StockStatus {
  const onHand = Number(levels.onHand)
  const reorder = Number(levels.reorderPoint)
  const min = Number(levels.minStock)
  const max = levels.maxStock === null ? null : Number(levels.maxStock)

  if (onHand <= 0) return 'out'
  if (min > 0 && onHand < min) return 'low'
  if (reorder > 0 && onHand <= reorder) return 'reorder'
  if (max !== null && max > 0 && onHand > max) return 'over'
  return 'ok'
}

/** Text first: colour is only ever the second signal. */
export const STOCK_STATUS: Record<StockStatus, { label: string; badge: string }> = {
  out: { label: 'Out of stock', badge: 'badge-destructive' },
  low: { label: 'Below minimum', badge: 'badge-destructive' },
  reorder: { label: 'Reorder', badge: 'badge-warning' },
  ok: { label: 'In stock', badge: 'badge-success' },
  over: { label: 'Over maximum', badge: 'badge-info' },
}
