/**
 * Light / dark / system theme.
 *
 *   const [theme, setTheme] = useTheme()
 *   setTheme('dark')
 *
 * The choice is stored in localStorage; the `.dark` class on <html> is what
 * index.css keys every dark token off. index.html applies the stored choice
 * before first paint - keep its inline script in step with this file.
 *
 * 'system' follows the OS setting, live: switching the OS to dark at sunset
 * switches the app too, without a reload.
 *
 * A module-level store read through useSyncExternalStore rather than a
 * context: there is one theme per tab, and any component can read it
 * without a provider.
 */
import { useSyncExternalStore } from 'react'

export type Theme = 'light' | 'dark' | 'system'

const STORAGE_KEY = 'theme'
const media = window.matchMedia('(prefers-color-scheme: dark)')
const listeners = new Set<() => void>()

function read(): Theme {
  try {
    const value = localStorage.getItem(STORAGE_KEY)
    return value === 'light' || value === 'dark' ? value : 'system'
  } catch {
    // Storage blocked (private mode, site data off): follow the OS.
    return 'system'
  }
}

let current: Theme = read()

function apply() {
  const dark = current === 'dark' || (current === 'system' && media.matches)
  document.documentElement.classList.toggle('dark', dark)
}

export function setTheme(theme: Theme) {
  current = theme
  try {
    if (theme === 'system') localStorage.removeItem(STORAGE_KEY)
    else localStorage.setItem(STORAGE_KEY, theme)
  } catch {
    // Still applies for this tab; it just will not be remembered.
  }

  // One cross-fade for the whole page (see index.css), then removed so it
  // does not slow every later hover transition.
  const root = document.documentElement
  root.classList.add('theme-transition')
  apply()
  window.setTimeout(() => root.classList.remove('theme-transition'), 250)

  listeners.forEach((listener) => listener())
}

media.addEventListener('change', () => {
  if (current === 'system') apply()
})

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

export function useTheme(): [Theme, (theme: Theme) => void] {
  const theme = useSyncExternalStore(subscribe, () => current)
  return [theme, setTheme]
}
