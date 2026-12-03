/**
 * Bearer token storage, for when Sanctum is used in TOKEN mode.
 *
 * Unused in cookie mode - the browser holds the session cookie and there is
 * nothing to store. See AUTH_MODE in lib/env.ts.
 *
 * ---------------------------------------------------------------------------
 * Where a token should live, and why this is a compromise
 * ---------------------------------------------------------------------------
 * In memory only          safest; a single XSS cannot read it, because there
 *                         is nothing persistent to read. Costs a re-login on
 *                         every page refresh.
 *
 * sessionStorage (here)   survives refresh, cleared when the tab closes.
 *                         READABLE by any script on the page.
 *
 * localStorage            survives everything, including days later on a
 *                         shared machine. Worst of the three - avoid.
 *
 * None of them is as safe as a cookie, which is the actual argument for cookie
 * mode: an httpOnly session cookie cannot be read by JavaScript at all, so XSS
 * cannot exfiltrate it. If you have the choice, choose cookie mode.
 *
 * The in-memory copy is the one actually read on each request; sessionStorage
 * is only consulted once at startup. That keeps the hot path off storage and
 * makes "where does the token come from?" answerable in one place.
 */

const STORAGE_KEY = 'auth-token'

let token: string | null = null

/** Reads the persisted token once, at module load. */
try {
  token = sessionStorage.getItem(STORAGE_KEY)
} catch {
  // Private browsing and some locked-down configurations throw on access.
  // A failure here must not stop the app booting.
  token = null
}

export function getToken(): string | null {
  return token
}

export function setToken(value: string | null): void {
  token = value
  try {
    if (value) sessionStorage.setItem(STORAGE_KEY, value)
    else sessionStorage.removeItem(STORAGE_KEY)
  } catch {
    // In-memory still works; the session just will not survive a refresh.
  }
}
