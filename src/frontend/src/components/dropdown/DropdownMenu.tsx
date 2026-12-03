/**
 * A button that opens a menu of links and actions.
 *
 *   <DropdownMenu
 *     label="Account"
 *     trigger={<span>Jane</span>}
 *     items={[
 *       { label: 'Profile', to: '/profile' },
 *       { type: 'separator' },
 *       { label: 'Sign out', onSelect: logout, tone: 'danger' },
 *     ]}
 *   />
 *
 * Follows the WAI-ARIA menu button pattern, so it works without a mouse:
 *
 *   Enter / Space / ↓ on the button   open, focus the first item
 *   ↑ ↓ Home End                      move between items
 *   Esc                               close, focus back on the button
 *   Tab, or a click outside           close
 *
 * Styles: src/styles/dropdown.css.
 */
import { useEffect, useId, useRef, useState } from 'react'
import { Link } from 'react-router'
import { CaretDown, Check, type Icon } from '@phosphor-icons/react'
import { cn } from '@/lib/utils'

export type DropdownItem =
  | { type?: 'link'; label: string; to: string; icon?: Icon }
  | {
      type?: 'action'
      label: string
      onSelect: () => void
      tone?: 'danger'
      icon?: Icon
    }
  /** One of a set, e.g. Light / Dark / System. Stays open on select, so the
      change is visible and another can be tried. */
  | { type: 'radio'; label: string; checked: boolean; onSelect: () => void }
  /** Names the radio group under it. Not focusable. */
  | { type: 'label'; label: string }
  | { type: 'separator' }

interface DropdownMenuProps {
  /** What the button shows, e.g. an avatar and a name. */
  trigger: React.ReactNode
  /** Accessible name for the button when `trigger` is not plain text. */
  label: string
  items: DropdownItem[]
  /** Shown at the top of the open menu, e.g. who is signed in. Not focusable. */
  header?: React.ReactNode
  className?: string
}

export function DropdownMenu({
  trigger,
  label,
  items,
  header,
  className,
}: DropdownMenuProps) {
  const [open, setOpen] = useState(false)
  const rootRef = useRef<HTMLDivElement>(null)
  const buttonRef = useRef<HTMLButtonElement>(null)
  const menuRef = useRef<HTMLDivElement>(null)
  const menuId = useId()

  const menuItems = () =>
    Array.from(
      menuRef.current?.querySelectorAll<HTMLElement>(
        '[role="menuitem"], [role="menuitemradio"]',
      ) ?? [],
    )

  function close(returnFocus = false) {
    setOpen(false)
    if (returnFocus) buttonRef.current?.focus()
  }

  // While open: a press outside closes it. pointerdown rather than click, so
  // it closes before whatever was pressed reacts.
  useEffect(() => {
    if (!open) return
    function onPointerDown(event: PointerEvent) {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false)
    }
    document.addEventListener('pointerdown', onPointerDown)
    return () => document.removeEventListener('pointerdown', onPointerDown)
  }, [open])

  // Focus the first item once the menu is in the DOM.
  useEffect(() => {
    if (open) menuItems()[0]?.focus()
  }, [open])

  function onMenuKeyDown(event: React.KeyboardEvent) {
    const list = menuItems()
    const index = list.indexOf(document.activeElement as HTMLElement)
    const move = (to: number) => {
      event.preventDefault()
      list[(to + list.length) % list.length]?.focus()
    }

    switch (event.key) {
      case 'ArrowDown':
        return move(index + 1)
      case 'ArrowUp':
        return move(index - 1)
      case 'Home':
        return move(0)
      case 'End':
        return move(list.length - 1)
      case 'Escape':
        event.preventDefault()
        return close(true)
      case 'Tab':
        return close()
    }
  }

  return (
    <div ref={rootRef} className={cn('dropdown', className)}>
      <button
        ref={buttonRef}
        type="button"
        className="dropdown-trigger"
        aria-label={label}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? menuId : undefined}
        onClick={() => setOpen((value) => !value)}
        onKeyDown={(event) => {
          if (event.key === 'ArrowDown' && !open) {
            event.preventDefault()
            setOpen(true)
          }
        }}
      >
        {trigger}
        <CaretDown aria-hidden className="dropdown-caret" />
      </button>

      {open && (
        <div
          ref={menuRef}
          id={menuId}
          role="menu"
          aria-label={label}
          className="dropdown-menu"
          onKeyDown={onMenuKeyDown}
        >
          {header && <div className="dropdown-header">{header}</div>}

          {items.map((item, i) =>
            item.type === 'separator' ? (
              <div key={i} role="separator" className="dropdown-separator" />
            ) : item.type === 'label' ? (
              <div key={i} role="presentation" className="dropdown-label">
                {item.label}
              </div>
            ) : item.type === 'radio' ? (
              <button
                key={i}
                type="button"
                role="menuitemradio"
                aria-checked={item.checked}
                tabIndex={-1}
                className="dropdown-item"
                onClick={item.onSelect}
              >
                {item.label}
                <Check aria-hidden className="dropdown-check" weight="bold" />
              </button>
            ) : 'to' in item ? (
              <Link
                key={i}
                to={item.to}
                role="menuitem"
                // Roving focus: arrows move focus, Tab leaves the menu.
                tabIndex={-1}
                className="dropdown-item"
                onClick={() => close()}
              >
                {item.icon && <item.icon aria-hidden />}
                {item.label}
              </Link>
            ) : (
              <button
                key={i}
                type="button"
                role="menuitem"
                tabIndex={-1}
                className={cn(
                  'dropdown-item',
                  item.tone === 'danger' && 'dropdown-item-danger',
                )}
                onClick={() => {
                  close()
                  item.onSelect()
                }}
              >
                {item.icon && <item.icon aria-hidden />}
                {item.label}
              </button>
            ),
          )}
        </div>
      )}
    </div>
  )
}
