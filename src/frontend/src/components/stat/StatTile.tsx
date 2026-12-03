/**
 * One KPI: a label, a big number and what it means.
 *
 *   <StatTile
 *     label="Needs reorder"
 *     value="12"
 *     hint="At or below their reorder point"
 *     icon={ArrowsClockwise}
 *     tone="warning"
 *   />
 *
 * `tone` tints the icon only. The label and hint carry the meaning, so the
 * colour is never the only signal (and a tile reading "0" can stay calm by
 * passing tone="success").
 *
 * The label is the tile's heading for screen readers: <dl> pairs "Needs
 * reorder" with "12" when read, instead of a bare number.
 *
 * Styles: src/styles/stat.css.
 */
import type { Icon } from '@phosphor-icons/react'
import { cn } from '@/lib/utils'

export type StatTone = 'neutral' | 'success' | 'warning' | 'destructive'

interface StatTileProps {
  label: string
  value: React.ReactNode
  hint?: React.ReactNode
  icon: Icon
  tone?: StatTone
  className?: string
}

export function StatTile({
  label,
  value,
  hint,
  icon: IconComponent,
  tone = 'neutral',
  className,
}: StatTileProps) {
  return (
    <dl className={cn('stat-tile', className)} data-tone={tone}>
      <div className="stat-tile-head">
        <dt className="stat-tile-label">{label}</dt>
        <span aria-hidden className="stat-tile-icon">
          <IconComponent weight="duotone" />
        </span>
      </div>
      <dd className="stat-tile-value">{value}</dd>
      {hint && <dd className="stat-tile-hint">{hint}</dd>}
    </dl>
  )
}

/** Same box while loading, so the grid does not jump when data lands. */
export function StatTileSkeleton() {
  return (
    <div aria-hidden className="stat-tile">
      <div className="skeleton skeleton-text w-24" />
      <div className="skeleton mt-3 h-8 w-16" />
      <div className="skeleton skeleton-text mt-2 w-32" />
    </div>
  )
}
