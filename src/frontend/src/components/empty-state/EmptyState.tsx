/**
 * What a page or card shows when there is nothing in it yet.
 *
 *   <EmptyState
 *     title="No items yet"
 *     description="Items you add show up here."
 *     action={<Link className="btn btn-primary btn-sm" to="/items/new">Add item</Link>}
 *   />
 *
 * `icon` is an optional Phosphor icon above the title - decorative, the
 * title says it.
 *
 * Say what is missing and, when you can, offer the next step. For an empty
 * DataTable, its own `emptyMessage` is usually enough.
 *
 * Styles: src/styles/empty-state.css.
 */
import type { Icon } from '@phosphor-icons/react'
import { cn } from '@/lib/utils'

interface EmptyStateProps {
  title: string
  icon?: Icon
  description?: React.ReactNode
  action?: React.ReactNode
  className?: string
}

export function EmptyState({
  title,
  icon: IconComponent,
  description,
  action,
  className,
}: EmptyStateProps) {
  return (
    <div className={cn('empty-state', className)}>
      {IconComponent && (
        <IconComponent aria-hidden weight="duotone" className="empty-state-icon" />
      )}
      <p className="empty-state-title">{title}</p>
      {description && <p className="empty-state-description">{description}</p>}
      {action && <div className="empty-state-action">{action}</div>}
    </div>
  )
}
