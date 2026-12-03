/**
 * Ctrl+K (⌘K on a Mac) - jump to any page or item by typing.
 *
 *   <CommandPalette />      renders its own trigger button (the header's
 *                           search box) and the dialog
 *
 * Built for warehouse work: an item is found by SKU or name as you type, and
 * a barcode scanner works too - it types the code and presses Enter, and an
 * exact SKU match opens that item even before the type-ahead has caught up.
 *
 * Keyboard (WAI-ARIA combobox + listbox pattern):
 *
 *   Ctrl+K / ⌘K, or /     open (/ only when not already typing somewhere)
 *   ↑ ↓                   move through results
 *   Enter                 open the highlighted result
 *   Esc                   close, focus back where it was
 *
 * Focus stays in the input the whole time; the highlighted option is
 * announced through aria-activedescendant, which is what lets the user keep
 * typing while moving through the list.
 *
 * Built on Base UI's Dialog (focus trap, Esc, scroll lock, exit animation).
 * Styles: src/styles/command-palette.css.
 */
import { useEffect, useId, useState } from 'react'
import { useNavigate } from 'react-router'
import { Dialog } from '@base-ui/react/dialog'
import {
  ArrowRight,
  KeyReturn,
  MagnifyingGlass,
  Moon,
  Package,
  Sun,
  type Icon,
} from '@phosphor-icons/react'
import { NAV_ITEMS } from '@/app/nav'
import { listItems } from '@/features/items/api'
import { STOCK_STATUS, stockStatus } from '@/features/items/stock'
import { setTheme, useTheme } from '@/lib/theme'
import type { Item } from '@/types/item'

interface Option {
  id: string
  group: 'Items' | 'Pages' | 'Actions'
  label: string
  /** Second line, e.g. the item name under its SKU. */
  detail?: string
  icon: Icon
  /** Render the label as a code (Fira Code). */
  mono?: boolean
  badge?: { label: string; className: string }
  run: () => void
}

type ItemResults = { query: string; items: Item[] } | null

const IS_MAC = /Mac|iPhone|iPad/.test(navigator.platform)

export function CommandPalette() {
  const [open, setOpen] = useState(false)

  // Global shortcut. Ctrl+K works from anywhere, even inside an input -
  // that is what it is for. "/" only when not typing, or it could never be
  // typed into a field.
  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      const typing =
        event.target instanceof HTMLElement &&
        (event.target.isContentEditable ||
          ['INPUT', 'TEXTAREA', 'SELECT'].includes(event.target.tagName))

      if ((event.key === 'k' || event.key === 'K') && (event.metaKey || event.ctrlKey)) {
        event.preventDefault()
        setOpen((value) => !value)
      } else if (event.key === '/' && !typing && !event.metaKey && !event.ctrlKey) {
        event.preventDefault()
        setOpen(true)
      }
    }
    document.addEventListener('keydown', onKeyDown)
    return () => document.removeEventListener('keydown', onKeyDown)
  }, [])

  return (
    <Dialog.Root open={open} onOpenChange={setOpen}>
      <Dialog.Trigger className="palette-trigger">
        <MagnifyingGlass aria-hidden />
        <span className="palette-trigger-text">Search items, pages...</span>
        <kbd className="palette-trigger-kbd" aria-hidden>
          {IS_MAC ? '⌘' : 'Ctrl'} K
        </kbd>
        <span className="sr-only">(shortcut {IS_MAC ? 'Command' : 'Control'} K)</span>
      </Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Backdrop className="palette-backdrop" />
        <Dialog.Popup className="palette" aria-label="Command palette">
          {/* Remounted on each open (Base UI unmounts on close), so the
              query starts empty every time. */}
          <PaletteBody onDone={() => setOpen(false)} />
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  )
}

function PaletteBody({ onDone }: { onDone: () => void }) {
  const navigate = useNavigate()
  const [theme] = useTheme()
  const [query, setQuery] = useState('')
  const [active, setActive] = useState(0)
  const [results, setResults] = useState<ItemResults>(null)
  const listId = useId()

  const term = query.trim()

  // Type-ahead for items. 200ms pause, previous request aborted - a slow
  // answer for "dri" must not land after the one for "drill".
  useEffect(() => {
    if (!term) return
    const controller = new AbortController()
    const timer = setTimeout(() => {
      listItems({ search: term, per_page: 6 }, controller.signal)
        .then((page) => setResults({ query: term, items: page.data }))
        .catch(() => {
          if (!controller.signal.aborted) setResults({ query: term, items: [] })
        })
    }, 200)
    return () => {
      clearTimeout(timer)
      controller.abort()
    }
  }, [term])

  function go(to: string) {
    onDone()
    navigate(to)
  }

  // ── Options, derived during render ────────────────────────────────────
  const lower = term.toLowerCase()
  const itemsReady = results !== null && results.query === term
  const items = term && itemsReady ? results.items : []

  const options: Option[] = [
    ...items.map((item): Option => {
      const status =
        item.onHand === undefined ? null : stockStatus({ ...item, onHand: item.onHand })
      return {
        id: `item-${item.id}`,
        group: 'Items',
        label: item.sku,
        detail: item.name,
        icon: Package,
        mono: true,
        badge:
          status && status !== 'ok'
            ? { label: STOCK_STATUS[status].label, className: STOCK_STATUS[status].badge }
            : undefined,
        run: () => go(`/items/${item.id}`),
      }
    }),
    ...NAV_ITEMS.filter(
      (page) =>
        !lower || `${page.label} ${page.keywords ?? ''}`.toLowerCase().includes(lower),
    ).map((page): Option => ({
      id: `page-${page.to}`,
      group: 'Pages',
      label: page.label,
      icon: page.icon,
      run: () => go(page.to),
    })),
    ...(term
      ? [
          {
            id: 'search-all',
            group: 'Actions' as const,
            label: `Search all items for "${term}"`,
            icon: ArrowRight,
            run: () => go(`/items?q=${encodeURIComponent(term)}`),
          },
        ]
      : []),
    ...(!term || 'theme dark light mode'.includes(lower)
      ? [
          {
            id: 'theme',
            group: 'Actions' as const,
            label: isDark(theme) ? 'Switch to light theme' : 'Switch to dark theme',
            icon: isDark(theme) ? Sun : Moon,
            run: () => {
              setTheme(isDark(theme) ? 'light' : 'dark')
              onDone()
            },
          },
        ]
      : []),
  ]

  // Typing changes the list under the cursor; clamp instead of resetting in
  // an effect.
  const activeIndex = Math.min(active, Math.max(0, options.length - 1))
  const activeOption = options[activeIndex]

  useEffect(() => {
    if (!activeOption) return
    document.getElementById(optionDomId(listId, activeOption.id))?.scrollIntoView({
      block: 'nearest',
    })
  }, [activeOption, listId])

  /** Enter before the type-ahead answered: resolve an exact SKU directly. */
  async function enterWithoutResults() {
    try {
      const page = await listItems({ search: term, per_page: 5 })
      const hit = page.data.find((item) => item.sku.toLowerCase() === lower)
      go(hit ? `/items/${hit.id}` : `/items?q=${encodeURIComponent(term)}`)
    } catch {
      go(`/items?q=${encodeURIComponent(term)}`)
    }
  }

  function onKeyDown(event: React.KeyboardEvent<HTMLInputElement>) {
    const move = (to: number) => {
      event.preventDefault()
      if (options.length) setActive((to + options.length) % options.length)
    }
    switch (event.key) {
      case 'ArrowDown':
        return move(activeIndex + 1)
      case 'ArrowUp':
        return move(activeIndex - 1)
      case 'Home':
        return move(0)
      case 'End':
        return move(options.length - 1)
      case 'Enter':
        event.preventDefault()
        if (term && !itemsReady) return void enterWithoutResults()
        return activeOption?.run()
    }
  }

  const groups = (['Items', 'Pages', 'Actions'] as const)
    .map((group) => ({ group, options: options.filter((o) => o.group === group) }))
    .filter((g) => g.options.length > 0)

  return (
    <>
      <div className="palette-search">
        <MagnifyingGlass aria-hidden className="palette-search-icon" />
        <input
          className="palette-input"
          placeholder="Type a SKU, item name or page..."
          aria-label="Search items and pages"
          role="combobox"
          aria-expanded
          aria-controls={listId}
          aria-autocomplete="list"
          aria-activedescendant={
            activeOption ? optionDomId(listId, activeOption.id) : undefined
          }
          autoComplete="off"
          spellCheck={false}
          enterKeyHint="go"
          value={query}
          onChange={(event) => {
            setQuery(event.target.value)
            setActive(0)
          }}
          onKeyDown={onKeyDown}
        />
        {term && !itemsReady && (
          <span className="palette-searching" role="status">
            Searching...
          </span>
        )}
      </div>

      <div id={listId} role="listbox" aria-label="Results" className="palette-list">
        {term && itemsReady && items.length === 0 && (
          // A dead end with a way out: the "Search all items" action below.
          <p className="palette-empty">
            No item matches <span className="sku">{term}</span>. Try part of the name, or
            search all items.
          </p>
        )}
        {groups.map(({ group, options: groupOptions }) => (
          <div key={group} role="group" aria-label={group} className="palette-group">
            <div aria-hidden className="palette-group-label">
              {group}
            </div>
            {groupOptions.map((option) => {
              const OptionIcon = option.icon
              const selected = option.id === activeOption?.id
              return (
                <div
                  key={option.id}
                  id={optionDomId(listId, option.id)}
                  role="option"
                  aria-selected={selected}
                  className="palette-option"
                  // Hover moves the highlight, so mouse and keyboard agree on
                  // what Enter would open.
                  onPointerMove={() => setActive(options.indexOf(option))}
                  // mousedown would blur the input first; click is fine since
                  // focus never leaves it (preventDefault keeps it there).
                  onMouseDown={(event) => event.preventDefault()}
                  onClick={option.run}
                >
                  <OptionIcon aria-hidden className="palette-option-icon" />
                  <span className="palette-option-text">
                    <span className={option.mono ? 'sku font-medium' : undefined}>
                      {option.label}
                    </span>
                    {option.detail && (
                      <span className="palette-option-detail">{option.detail}</span>
                    )}
                  </span>
                  {option.badge && (
                    <span className={`badge ${option.badge.className}`}>
                      {option.badge.label}
                    </span>
                  )}
                  {selected && <KeyReturn aria-hidden className="palette-option-enter" />}
                </div>
              )
            })}
          </div>
        ))}
      </div>

      <div aria-hidden className="palette-footer">
        <span>
          <kbd>↑</kbd> <kbd>↓</kbd> move
        </span>
        <span>
          <kbd>Enter</kbd> open
        </span>
        <span>
          <kbd>Esc</kbd> close
        </span>
      </div>
    </>
  )
}

function optionDomId(listId: string, optionId: string) {
  return `${listId}-${optionId}`
}

function isDark(theme: ReturnType<typeof useTheme>[0]) {
  return (
    theme === 'dark' ||
    (theme === 'system' && document.documentElement.classList.contains('dark'))
  )
}
