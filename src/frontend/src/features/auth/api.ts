/**
 * The only file that knows your auth endpoints exist.
 *
 * Matched to routes/api.php:
 *
 *   POST /api/v1/login          public
 *   POST /api/v1/logout         auth:sanctum
 *   POST /api/v1/verify-token   auth:sanctum   <- used instead of GET /user
 *
 * VITE_API_URL must end in /api/v1, because every route above sits inside
 * Route::prefix('v1') under the api middleware group.
 *
 * ---------------------------------------------------------------------------
 * There is no GET /user in your API
 * ---------------------------------------------------------------------------
 * Sanctum's scaffolding provides one and most tutorials assume it, but your
 * routes file does not define it. `verify-token` is the equivalent here: it
 * sits behind auth:sanctum, so reaching it at all proves the session is valid,
 * and a 401 means it is not.
 *
 * It is a POST, not a GET, which matters more than it looks - a GET against a
 * POST-only route returns 405, not 401, and AuthProvider would read that as
 * "something is broken" rather than "nobody is signed in".
 */
import { ApiError, request, csrf } from '@/lib/http'
import { AUTH_MODE, USE_MOCK_AUTH } from '@/lib/env'
import { setToken } from '@/features/auth/token'
import type { ChangePasswordInput, LoginCredentials, User } from '@/types/auth'

/**
 * Laravel response shapes vary by project, and I have not seen your
 * AuthController - so this tolerates the common ones rather than guessing:
 *
 *   { ...user }
 *   { data: { ...user } }
 *   { user: {...}, token: "1|abc" }
 *   { data: {...}, access_token: "1|abc" }
 *
 * If yours differs, this is the one place to change.
 */
interface AuthResponse {
  data?: AuthResponse | User
  user?: User
  token?: string
  access_token?: string
}

export async function login(credentials: LoginCredentials): Promise<User> {
  // The mock branch lives HERE, at the API boundary, and nowhere else.
  // A DYNAMIC import: a static one keeps the mock module in the dependency
  // graph, so its strings reach the production bundle even unreferenced.
  if (USE_MOCK_AUTH) return (await import('@/features/auth/mock')).mockLogin(credentials)

  // No-op in token mode. In cookie mode it must run before EVERY login, not
  // once at startup - the cookie may have expired while the page sat open.
  await csrf()

  const response = await request<AuthResponse>('/login', {
    method: 'POST',
    body: credentials,
  })

  /* ── The mismatch that produces "logged out on refresh" ────────────────
   *
   * If the API returns a token but we are in cookie mode, we throw the token
   * away. Login LOOKS fine - the response carries the user, so the dashboard
   * renders - but nothing identifies you on the next request, so the session
   * check on refresh 401s and you are bounced to the login screen.
   *
   * Nothing visible distinguishes that from a working login until you
   * refresh, which is why it is worth saying out loud the moment it happens.
   */
  if (AUTH_MODE === 'cookie' && import.meta.env.DEV) {
    const strayToken = extractToken(response)
    if (strayToken) {
      console.warn(
        `%c[auth]%c POST /login returned a TOKEN, but VITE_AUTH_MODE is "cookie".\n` +
          `The token is being discarded, so the next request is unauthenticated ` +
          `and you will be logged out on refresh.\n\n` +
          `Fix: set VITE_AUTH_MODE="token" in .env and restart the dev server.`,
        'color:#ef4444;font-weight:bold',
        'color:inherit',
      )
    } else if (!document.cookie.includes('XSRF-TOKEN')) {
      // No token AND no CSRF cookie: the handshake never produced one, so
      // there is probably no session cookie either.
      console.warn(
        `%c[auth]%c Login succeeded but there is no XSRF-TOKEN cookie and no ` +
          `token in the response.\n` +
          `Nothing identifies you on the next request. Check under ` +
          `Application > Cookies for "laravel_session" - if it is absent, the ` +
          `server never created a session (SESSION_DRIVER unreachable?).`,
        'color:#f59e0b;font-weight:bold',
        'color:inherit',
      )
    }
  }

  if (AUTH_MODE === 'token') {
    const token = extractToken(response)
    if (!token) {
      // Failing loudly here beats a silent 401 on the next request, which
      // looks like "my login did not work" and sends you hunting in the
      // wrong place.
      throw new Error(
        'VITE_AUTH_MODE is "token" but POST /login returned no token. Either ' +
          'your API uses cookie mode (remove the setting), or the token is ' +
          'under a different key - see extractToken below.',
      )
    }
    setToken(token)
  }

  return unwrapUser(response)
}

export async function logout(): Promise<void> {
  if (USE_MOCK_AUTH) return (await import('@/features/auth/mock')).mockLogout()

  try {
    await request<null>('/logout', { method: 'POST' })
  } catch (err) {
    // Signing out must NEVER fail at the UI.
    //
    // A 401 here means the server already considers you unauthenticated -
    // which is the state logout was trying to reach. Treating that as an
    // error is backwards: it leaves an "Unauthenticated" exception on screen
    // for an action that, from the user's point of view, worked.
    //
    // Anything else (server down, network gone) is also not worth blocking
    // on. Clearing local state is the part that matters and happens below.
    if (!(err instanceof ApiError) || err.status !== 401) {
      console.warn('[auth] logout request failed; clearing local state anyway', err)
    }
  } finally {
    // Clear the token whatever happened. Leaving one behind after the user
    // clicked "sign out" is worse than a failed server-side revoke.
    if (AUTH_MODE === 'token') setToken(null)
  }
}

/**
 * Changes the signed-in user's password.
 *
 * The server revokes every OTHER token but keeps the one sending this
 * request, so the stored token stays valid and nothing needs updating here.
 *
 * Throws ApiError: 422 with field errors (wrong current password, rules,
 * confirmation), 429 after 5 attempts a minute.
 */
export async function changePassword(input: ChangePasswordInput): Promise<void> {
  // Nothing to change in mock mode; pretend it worked so the screen can be
  // built without a backend.
  if (USE_MOCK_AUTH) return

  await csrf()
  await request<{ message: string }>('/change-password', { method: 'POST', body: input })
}

/**
 * Asks "is there a session, and whose?". Called once on page load.
 *
 * A 401 here is the EXPECTED answer for a visitor who is not signed in -
 * AuthProvider treats it as 'anonymous', not as an error.
 */
export async function verify(signal?: AbortSignal): Promise<User> {
  if (USE_MOCK_AUTH) return (await import('@/features/auth/mock')).mockMe()

  const response = await request<AuthResponse>('/verify-token', {
    method: 'POST',
    signal,
  })

  return unwrapUser(response)
}

/* ── Response-shape tolerance ─────────────────────────────────────────────
 *
 * These exist because I am guessing at your AuthController's output. Once you
 * have confirmed the real shape, simplify them: a tolerant parser nobody
 * revisits hides the day the shape changes.
 */

/**
 * Finds the token wherever Laravel put it.
 *
 * Real controllers scatter it: top level, inside `data`, or - as here -
 * inside the user resource itself. And the key is `token`, `access_token`,
 * `api_token` or, under Laravel's camelCase conventions, `apiToken`.
 *
 * Searching a known set of keys at a known set of depths beats guessing one
 * shape, because getting it wrong looks identical to "login is broken": the
 * request succeeds, the user renders, and every request afterwards is 401.
 */
const TOKEN_KEYS = ['token', 'access_token', 'apiToken', 'api_token'] as const

function pickToken(obj: unknown): string | undefined {
  if (!obj || typeof obj !== 'object') return undefined
  const record = obj as Record<string, unknown>

  for (const key of TOKEN_KEYS) {
    const value = record[key]
    if (typeof value === 'string' && value.length > 0) return value
  }
  return undefined
}

function extractToken(response: AuthResponse): string | undefined {
  // Top level, then the two containers a Laravel response normally uses.
  return (
    pickToken(response) ??
    pickToken(response.user) ??
    pickToken(response.data) ??
    // One level deeper: { data: { user: { apiToken } } }
    pickToken((response.data as AuthResponse | undefined)?.user)
  )
}

function unwrapUser(response: AuthResponse | User): User {
  if (!response || typeof response !== 'object') return response as User

  const candidate = response as AuthResponse

  // A real user object has an email; a wrapper does not.
  if ('email' in candidate) return candidate as unknown as User
  if (candidate.user) return candidate.user
  if (candidate.data) return unwrapUser(candidate.data)

  return response as User
}
