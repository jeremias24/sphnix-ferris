/**
 * Table row density - one choice for every table: someone who wants compact
 * rows wants them everywhere. Remembered in localStorage.
 *
 * A module-level store (like lib/theme.ts), so a page can put the toggle in
 * its own toolbar while DataTable reads the value - no prop threading.
 */
import { useSyncExternalStore } from 'react'

export type Density = 'comfortable' | 'compact'

const STORAGE_KEY = 'table-density'
const listeners = new Set<() => void>()

function read(): Density {
  try {
    return localStorage.getItem(STORAGE_KEY) === 'compact' ? 'compact' : 'comfortable'
  } catch {
    return 'comfortable'
  }
}

let current: Density = read()

export function setDensity(value: Density) {
  current = value
  try {
    localStorage.setItem(STORAGE_KEY, value)
  } catch {
    // Not remembered; still applies until the page reloads.
  }
  listeners.forEach((listener) => listener())
}

export function useDensity(): Density {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
    () => current,
  )
}
