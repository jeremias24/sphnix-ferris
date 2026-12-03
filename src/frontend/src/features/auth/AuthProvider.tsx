/**
 * Auth state for the whole app, built from four foundational hooks:
 * useReducer, useEffect, useCallback and useContext.
 *
 * ---------------------------------------------------------------------------
 * Why useReducer rather than useState here
 * ---------------------------------------------------------------------------
 * useState is right when a value changes on its own. Auth is not that: a login
 * failing has to clear the user, set an error, and leave the status consistent
 * in one go. With separate useState calls those are separate renders, and a
 * render can happen in between showing a half-updated screen.
 *
 * A reducer makes every change ONE named transition. The payoff is that you can
 * read `authReducer` and see the complete list of things that can happen to
 * auth state in this app - which you cannot do when setters are scattered
 * across components.
 *
 * This is still a foundational hook, not a library. No Redux, no Zustand.
 */
import { useCallback, useEffect, useReducer, type ReactNode } from 'react'
import { AuthContext, type AuthContextValue } from '@/features/auth/auth-context'
import * as authApi from '@/features/auth/api'
import { ApiError } from '@/lib/http'
import { PROXY_TARGET } from '@/lib/env'
import type { AuthState, LoginCredentials, User } from '@/types/auth'

/* ── The transitions ──────────────────────────────────────────────────── */

type AuthAction =
  | { type: 'session/found'; user: User }
  | { type: 'session/absent' }
  | { type: 'login/started' }
  | { type: 'login/succeeded'; user: User }
  | { type: 'login/failed'; error: string; errors: Record<string, string[]> }
  | { type: 'logout/done' }

/**
 * A reducer is a plain function: (current state, action) -> next state.
 *
 * It must be PURE - no fetch calls, no Date.now(), no mutation of `state`.
 * React may call it twice with the same input to check that, and an impure
 * reducer produces bugs that only appear in development Strict Mode, which
 * people then wrongly blame on Strict Mode.
 *
 * Note it is declared outside the component. Nothing inside it depends on
 * props, so re-creating it every render would be waste.
 */
// `_state` is unused, and that is worth noticing rather than hiding: every
// auth transition here replaces the state outright, so none of them needs to
// read the previous one. A reducer that DOES need it - a counter, a list you
// append to, a retry tally - would use it, and then the underscore comes off.
function authReducer(_state: AuthState, action: AuthAction): AuthState {
  // Dev-only trace of every auth transition, in order, with timings.
  //
  // "I get logged out right after logging in" is always a SEQUENCE problem,
  // and a sequence is the one thing you cannot see from the screen. Printing
  // each transition turns it into something readable:
  //
  //   login/succeeded  -> authenticated
  //   session/absent   -> anonymous      <- this is the logout, and whatever
  //                                         dispatched it is the bug
  if (import.meta.env.DEV) {
    console.info(
      `%c[auth]%c ${_state.status} --(${action.type})-->`,
      'color:#a855f7;font-weight:bold',
      'color:inherit',
    )
  }

  switch (action.type) {
    case 'session/found':
      return { status: 'authenticated', user: action.user }

    case 'session/absent':
      return { status: 'anonymous' }

    case 'login/started':
      return { status: 'authenticating' }

    case 'login/succeeded':
      return { status: 'authenticated', user: action.user }

    case 'login/failed':
      return { status: 'error', error: action.error, errors: action.errors }

    case 'logout/done':
      return { status: 'anonymous' }

    default: {
      // Exhaustiveness check. Add a new action type and forget a case here,
      // and this line stops compiling. A `default: return state` would have
      // silently ignored it instead.
      const impossible: never = action
      return impossible
    }
  }
}

/* ── The context ──────────────────────────────────────────────────────── */

export function AuthProvider({ children }: { children: ReactNode }) {
  const [state, dispatch] = useReducer(authReducer, { status: 'checking' })

  /* ── Is there already a session? ──────────────────────────────────────
   *
   * Runs once on mount. The app must not decide what to render until this
   * answers, which is what the 'checking' status is for: without it, the login
   * screen flashes for a moment on every refresh before the session is found.
   *
   * The AbortController is the part worth internalising. Without it, a fast
   * unmount (React 19 Strict Mode remounts every component in development, and
   * your router may too) leaves the request running, and it dispatches into a
   * provider that is gone.
   */
  useEffect(() => {
    const controller = new AbortController()

    // Declared inside the effect, not outside. Anything the effect uses from
    // outside becomes a dependency; keeping it local keeps the dep array [].
    async function check() {
      try {
        const user = await authApi.verify(controller.signal)
        dispatch({ type: 'session/found', user })
      } catch (err) {
        // An abort is not a failure - it means we were unmounted, and
        // dispatching here is exactly what we are trying to avoid.
        if (err instanceof DOMException && err.name === 'AbortError') return

        if (import.meta.env.DEV) {
          const status = err instanceof ApiError ? err.status : '?'
          console.info(
            `%c[auth]%c session check failed (${status}) - treating as signed out.\n` +
              `A 401 here right after a successful login means the SESSION is not ` +
              `sticking. Check, in order:\n` +
              `  1. Did POST /login return a "token"? Then your API is token-based:\n` +
              `     set VITE_AUTH_MODE="token" in .env and restart.\n` +
              `  2. Did POST /login send a Set-Cookie header? If not, no session\n` +
              `     was created - check SESSION_DRIVER is reachable (redis!).\n` +
              `  3. Is the cookie being SENT back on /verify-token? Look at the\n` +
              `     request headers in the Network tab.`,
            'color:#f59e0b;font-weight:bold',
            'color:inherit',
          )
        }

        // A 401 is the EXPECTED answer for a visitor who is not signed in.
        // Treating it as an error would show a scary message on a normal
        // first visit.
        dispatch({ type: 'session/absent' })
      }
    }

    check()

    // The cleanup function. React runs it before the next effect run and on
    // unmount. This is the hook feature most often skipped and most often the
    // cause of "state update on unmounted component".
    return () => controller.abort()

    // [] = run once. `dispatch` is guaranteed stable by React, so it does not
    // belong here even though the effect uses it.
  }, [])

  /* ── Actions ──────────────────────────────────────────────────────────
   *
   * useCallback keeps these functions identity-stable across renders. That
   * matters because they go into the context value: a new function every
   * render means every consumer re-renders every time, and any child effect
   * with `[login]` in its deps re-runs forever.
   */
  const login = useCallback(async (credentials: LoginCredentials) => {
    dispatch({ type: 'login/started' })
    try {
      const user = await authApi.login(credentials)
      dispatch({ type: 'login/succeeded', user })
    } catch (err) {
      /* A non-ApiError means fetch itself failed - no HTTP response at all.
       *
       * That is a NETWORK problem, not an authentication one, and the two
       * need completely different fixes. Naming the address being dialled
       * matters: in proxy mode the browser requests /api/v1/login, so the
       * URL in the console is your Vite origin and gives no clue which
       * backend address actually refused the connection. */
      const apiError =
        err instanceof ApiError
          ? err
          : new ApiError(
              0,
              `Could not reach the API${
                PROXY_TARGET ? ` at ${PROXY_TARGET}` : ''
              }. No response at all - this is a network problem, not a login one.`,
            )

      if (!(err instanceof ApiError) && import.meta.env.DEV) {
        console.error(
          `%c[auth]%c fetch failed before any HTTP response.\n` +
            (PROXY_TARGET
              ? `Vite is proxying /api to ${PROXY_TARGET} and could not connect.\n` +
                `  1. Is Laravel actually running? Open ${PROXY_TARGET} in a tab.\n` +
                `  2. Is it bound to THAT address? \`php artisan serve\` listens on\n` +
                `     127.0.0.1 only; if you started it with --host=0.0.0.0 or on a\n` +
                `     LAN IP, point VITE_API_PROXY_TARGET at the same address.\n` +
                `  3. In Docker, is the container up and port 8000 published?\n` +
                `Check the VITE DEV SERVER terminal - a proxy failure is logged\n` +
                `there (ECONNREFUSED), not in this console.`
              : `Check the API is running and reachable.`),
          'color:#ef4444;font-weight:bold',
          'color:inherit',
        )
      }

      dispatch({
        type: 'login/failed',
        error: apiError.message,
        errors: apiError.errors,
      })

      // Re-thrown so the form can also react (keep focus, clear the password).
      // The reducer already has what it needs for display; this is for the
      // caller's own control flow.
      throw apiError
    }
  }, [])

  const logout = useCallback(async () => {
    try {
      await authApi.logout()
    } finally {
      // `finally`, deliberately. If the request fails - expired session,
      // server down - the user still clicked logout, and leaving them
      // "signed in" to a session that does not work is worse than a failed
      // server-side logout.
      dispatch({ type: 'logout/done' })
    }
  }, [])

  /* A note on useMemo:
   *
   * The textbook advice is to wrap this object in useMemo so consumers do not
   * re-render on every provider render. It is left out on purpose - `state`
   * changes on exactly the renders that matter, and `login`/`logout` are
   * already stable, so the object only changes when consumers genuinely need
   * to update. Adding useMemo here would be cargo cult. Add it when you have
   * measured a problem, not before.
   */
  const value: AuthContextValue = { state, login, logout }

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

/**
 * The consumer hook. Always ship one of these alongside a context rather than
 * exporting the context itself:
 *
 *   - it gives you the null check in one place
 *   - the error names the actual mistake, instead of surfacing later as
 *     "Cannot read properties of null (reading 'state')"
 *   - callers import one thing, not two
 */
