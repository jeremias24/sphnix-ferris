/**
 * Tabs built from data, like the sidebar's NAV_ITEMS.
 *
 *   <Tabs
 *     items={[
 *       { value: 'details', label: 'Details', content: <ItemDetails /> },
 *       { value: 'stock', label: 'Stock', content: <StockTable /> },
 *     ]}
 *   />
 *
 * Built on Base UI's Tabs (@base-ui/react): arrow keys move between tabs,
 * and the tab/panel ARIA wiring is done for you. The first tab is selected
 * unless `defaultValue` (uncontrolled) or `value` (controlled) says otherwise.
 *
 * Only the active panel is mounted, so a tab's data loads when it is opened.
 * Styles: src/styles/tabs.css.
 */
import { Tabs as BaseTabs } from '@base-ui/react/tabs'
import { cn } from '@/lib/utils'

export interface TabItem {
  value: string
  label: React.ReactNode
  content: React.ReactNode
  disabled?: boolean
}

interface TabsProps {
  items: TabItem[]
  defaultValue?: string
  value?: string
  onValueChange?: (value: string) => void
  className?: string
}

export function Tabs({
  items,
  defaultValue,
  value,
  onValueChange,
  className,
}: TabsProps) {
  return (
    <BaseTabs.Root
      className={cn('tabs', className)}
      defaultValue={defaultValue ?? items[0]?.value}
      value={value}
      onValueChange={(next) => onValueChange?.(next as string)}
    >
      <BaseTabs.List className="tabs-list">
        {items.map((item) => (
          <BaseTabs.Tab
            key={item.value}
            value={item.value}
            disabled={item.disabled}
            className="tabs-tab"
          >
            {item.label}
          </BaseTabs.Tab>
        ))}
      </BaseTabs.List>

      {items.map((item) => (
        <BaseTabs.Panel key={item.value} value={item.value} className="tabs-panel">
          {item.content}
        </BaseTabs.Panel>
      ))}
    </BaseTabs.Root>
  )
}
