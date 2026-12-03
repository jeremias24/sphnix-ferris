/**
 * Comfortable / compact rows. DataTable shows it next to its own search box;
 * a page that turns that off (searchable={false}) puts this in its toolbar.
 *
 * Two toggle buttons with aria-pressed rather than a radio group: each says
 * plainly what it does ("Compact rows"), and the pressed one is the current.
 */
import { ListDashes, Rows } from '@phosphor-icons/react'
import { setDensity, useDensity } from '@/components/data-table/density'
import { cn } from '@/lib/utils'

export function DensityToggle({ className }: { className?: string }) {
  const density = useDensity()

  return (
    <div role="group" aria-label="Row density" className={cn('segmented', className)}>
      <button
        type="button"
        aria-label="Comfortable rows"
        title="Comfortable rows"
        aria-pressed={density === 'comfortable'}
        onClick={() => setDensity('comfortable')}
      >
        <Rows aria-hidden />
      </button>
      <button
        type="button"
        aria-label="Compact rows"
        title="Compact rows"
        aria-pressed={density === 'compact'}
        onClick={() => setDensity('compact')}
      >
        <ListDashes aria-hidden />
      </button>
    </div>
  )
}
