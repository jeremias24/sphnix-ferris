/**
 * Display helpers for item values. Display only - never feed these back
 * into a calculation or a request.
 */
import type { TrackingType } from '@/types/item'

const peso = new Intl.NumberFormat('en-PH', { style: 'currency', currency: 'PHP' })

/** 7000 centavos -> "₱70.00". Formats from the integer, not the float. */
export function formatCentavos(centavos: number): string {
  return peso.format(centavos / 100)
}

/** "100.0000" with precision 0 -> "100"; "2.5000" with precision 3 -> "2.5". */
export function formatQty(value: string | null, precision = 4): string {
  if (value === null) return '-'
  return Number(value).toLocaleString('en-PH', { maximumFractionDigits: precision })
}

const dateTime = new Intl.DateTimeFormat('en-PH', {
  dateStyle: 'medium',
  timeStyle: 'short',
})

/** ISO timestamp -> "Oct 24, 2026, 3:15 PM". null stays null (shown as a dash). */
export function formatDateTime(value: string | null): string | null {
  if (value === null) return null
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? value : dateTime.format(date)
}

export const TRACKING_LABELS: Record<TrackingType, string> = {
  none: 'None',
  lot: 'Lot tracked',
  serial: 'Serialized',
}
