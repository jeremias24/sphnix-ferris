/**
 * Read-only label/value pairs - the "view" side of a record.
 *
 *   <DetailList
 *     items={[
 *       { label: 'SKU', value: item.sku },
 *       { label: 'Category', value: item.category?.name },
 *       { label: 'Status', value: <span className="badge badge-success">Active</span> },
 *     ]}
 *   />
 *
 * A real <dl>, so a screen reader announces each label with its value.
 * An empty value (null, undefined, '') shows as an em dash instead of a
 * blank gap that looks like a rendering bug.
 *
 * Label beside value when there is room, stacked on a narrow container.
 * Styles: src/styles/detail-list.css.
 */
import { cn } from '@/lib/utils'

export interface DetailItem {
  label: string
  value: React.ReactNode
}

interface DetailListProps {
  items: DetailItem[]
  className?: string
}

export function DetailList({ items, className }: DetailListProps) {
  return (
    <dl className={cn('detail-list', className)}>
      {items.map((item) => (
        <div key={item.label} className="detail-list-row">
          <dt>{item.label}</dt>
          {/* 0 is a real value; only "nothing" becomes a dash. */}
          <dd>{item.value == null || item.value === '' ? '—' : item.value}</dd>
        </div>
      ))}
    </dl>
  )
}
