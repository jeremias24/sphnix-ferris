/**
 * The app shell: sidebar, header, and a slot for the page.
 *
 * `<Outlet />` is where the matched child route renders. Because this is a
 * layout route, the shell is NOT re-mounted when you navigate between pages -
 * so sidebar scroll position, an open menu and any state in here survive
 * navigation. Rendering the shell inside each page would lose all of that.
 *
 * The links come from NAV_ITEMS (src/app/nav.ts), plain data: a sidebar
 * built by hand drifts out of sync with the router; built from data, adding
 * a page is one entry.
 *
 * On a phone the sidebar is hidden and the ☰ button opens the same links in
 * a drawer from the left (Base UI Dialog: focus trapped inside, Esc closes,
 * focus returns to ☰). Following a link closes it.
 */
import { useState } from 'react'
import { NavLink, Outlet } from 'react-router'
import { Dialog } from '@base-ui/react/dialog'
import { Key, List, SignOut, UserCircle, X } from '@phosphor-icons/react'
import { NAV_ITEMS } from '@/app/nav'
import { CommandPalette } from '@/components/command-palette/CommandPalette'
import { DropdownMenu, type DropdownItem } from '@/components/dropdown/DropdownMenu'
import { useAuth } from '@/features/auth/useAuth'
import { env } from '@/lib/env'
import { useTheme, type Theme } from '@/lib/theme'
import { initials } from '@/lib/utils'

const THEMES: { value: Theme; label: string }[] = [
  { value: 'light', label: 'Light' },
  { value: 'dark', label: 'Dark' },
  { value: 'system', label: 'System' },
]

function accountItems(
  logout: () => void,
  theme: Theme,
  setTheme: (theme: Theme) => void,
): DropdownItem[] {
  return [
    { label: 'Profile', to: '/profile', icon: UserCircle },
    { label: 'Change password', to: '/change-password', icon: Key },
    { type: 'separator' },
    { type: 'label', label: 'Theme' },
    ...THEMES.map((option): DropdownItem => ({
      type: 'radio',
      label: option.label,
      checked: theme === option.value,
      onSelect: () => setTheme(option.value),
    })),
    { type: 'separator' },
    { label: 'Sign out', onSelect: logout, tone: 'danger', icon: SignOut },
  ]
}

/** The page links - same in the sidebar and the phone drawer. */
function NavLinks({ onNavigate }: { onNavigate?: () => void }) {
  return (
    <nav aria-label="Main" className="flex-1 space-y-1 p-3">
      {NAV_ITEMS.map((item) => (
        <NavLink
          key={item.to}
          to={item.to}
          end={item.end}
          // NavLink sets aria-current="page" on the active link, and
          // styles/nav.css styles that - so "which page am I on?" is
          // never tracked in state or in a className callback.
          className="nav-link"
          onClick={onNavigate}
        >
          <item.icon aria-hidden weight="duotone" />
          {item.label}
        </NavLink>
      ))}
    </nav>
  )
}

function Brand() {
  return (
    <span className="brand">
      <span aria-hidden className="brand-mark">
        {initials(env.appName).slice(0, 1)}
      </span>
      {env.appName}
    </span>
  )
}

export function AppLayout() {
  const { state, logout } = useAuth()
  const user = state.status === 'authenticated' ? state.user : null
  const [theme, setTheme] = useTheme()
  const [menuOpen, setMenuOpen] = useState(false)

  return (
    <div className="bg-background flex min-h-screen">
      <aside className="bg-card hidden w-60 shrink-0 border-r md:flex md:flex-col">
        <div className="flex h-14 items-center border-b px-5">
          <Brand />
        </div>
        <NavLinks />
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="bg-card sticky top-0 z-30 flex h-14 items-center gap-3 border-b px-4 sm:px-6">
          {/* Phone only: the sidebar is hidden below md. */}
          <Dialog.Root open={menuOpen} onOpenChange={setMenuOpen}>
            <Dialog.Trigger
              className="btn btn-ghost btn-icon md:hidden"
              aria-label="Open menu"
            >
              <List aria-hidden />
            </Dialog.Trigger>
            <Dialog.Portal>
              <Dialog.Backdrop className="form-shell-backdrop" />
              <Dialog.Popup className="mobile-nav" aria-label="Menu">
                <div className="flex h-14 items-center justify-between border-b px-5">
                  <Brand />
                  <Dialog.Close
                    className="btn btn-ghost btn-icon"
                    aria-label="Close menu"
                  >
                    <X aria-hidden />
                  </Dialog.Close>
                </div>
                <NavLinks onNavigate={() => setMenuOpen(false)} />
              </Dialog.Popup>
            </Dialog.Portal>
          </Dialog.Root>

          <CommandPalette />

          {/* Account actions, not page sections - so they live in this
              menu rather than in NAV_ITEMS. */}
          {user && (
            <DropdownMenu
              className="ml-auto"
              label={`Account menu for ${user.name}`}
              trigger={
                <>
                  <span aria-hidden className="avatar">
                    {initials(user.name)}
                  </span>
                  {/* Name hidden on a phone; the initials still show. */}
                  <span className="hidden sm:inline">{user.name}</span>
                </>
              }
              header={
                <>
                  <p className="truncate font-medium">{user.name}</p>
                  <p className="text-muted-foreground truncate text-xs">{user.email}</p>
                </>
              }
              items={accountItems(logout, theme, setTheme)}
            />
          )}
        </header>

        {/* min-w-0 on the flex parent above matters: without it a wide table
            here stretches the whole layout instead of scrolling inside it.
            This is the classic "my table broke the sidebar" cause. */}
        <main className="min-w-0 flex-1 p-4 sm:p-6">
          <Outlet />
        </main>
      </div>
    </div>
  )
}
