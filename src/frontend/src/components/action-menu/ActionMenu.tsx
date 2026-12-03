/**
 * A ⋮ button that opens a list of actions - one per table row.
 *
 *   <ActionMenu
 *     label={`Actions for ${item.sku}`}
 *     items={[
 *       { label: 'View', to: `/items/${item.id}`, icon: Eye },
 *       { label: 'Edit', to: { search: '?form=5' } },
 *       { type: 'separator' },
 *       { label: 'Delete', onSelect: () => askDelete(item), tone: 'danger' },
 *     ]}
 *   />
 *
 * Built on Base UI's Menu (@base-ui/react), NOT on DropdownMenu, for one
 * reason: the popup renders in a portal on <body>. DropdownMenu positions
 * its menu inside its own box, so in a table - which scrolls inside
 * .data-table-scroll (overflow-x: auto) - the menu would be clipped. Base UI
 * also flips it above the button near the bottom of the screen.
 *
 * Keyboard comes with it: Enter / ↓ opens, arrows move, typing a letter
 * jumps to that item, Esc closes and returns focus to the button.
 *
 * Same item shape as DropdownMenu, plus an optional Phosphor `icon` - drawn
 * aria-hidden, since the label already names the action.
 * Styles: src/styles/action-menu.css.
 */
import { Menu } from '@base-ui/react/menu'
import { DotsThreeVertical, type Icon } from '@phosphor-icons/react'
import { Link, type To } from 'react-router'
import { cn } from '@/lib/utils'

export type ActionMenuItem =
  | { type?: 'link'; label: string; to: To; icon?: Icon }
  | {
      type?: 'action'
      label: string
      onSelect: () => void
      tone?: 'danger'
      icon?: Icon
    }
  | { type: 'separator' }

interface ActionMenuProps {
  /** Accessible name for the ⋮ button, e.g. "Actions for SKU-001". */
  label: string
  items: ActionMenuItem[]
}

export function ActionMenu({ label, items }: ActionMenuProps) {
  return (
    <Menu.Root>
      <Menu.Trigger className="action-menu-trigger" aria-label={label}>
        <DotsThreeVertical aria-hidden className="size-5" weight="bold" />
      </Menu.Trigger>
      <Menu.Portal>
        <Menu.Positioner align="start" sideOffset={4} className="action-menu-positioner">
          <Menu.Popup className="action-menu">
            {items.map((item, i) =>
              item.type === 'separator' ? (
                <Menu.Separator key={i} className="action-menu-separator" />
              ) : 'to' in item ? (
                <Menu.LinkItem
                  key={i}
                  render={<Link to={item.to} />}
                  closeOnClick
                  className="action-menu-item"
                >
                  {item.icon && <item.icon aria-hidden />}
                  {item.label}
                </Menu.LinkItem>
              ) : (
                <Menu.Item
                  key={i}
                  onClick={item.onSelect}
                  className={cn(
                    'action-menu-item',
                    item.tone === 'danger' && 'action-menu-item-danger',
                  )}
                >
                  {item.icon && <item.icon aria-hidden />}
                  {item.label}
                </Menu.Item>
              ),
            )}
          </Menu.Popup>
        </Menu.Positioner>
      </Menu.Portal>
    </Menu.Root>
  )
}
