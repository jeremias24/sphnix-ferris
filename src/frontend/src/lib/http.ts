/**
 * A thin fetch wrapper. Deliberately NOT axios.
 *
 * You asked not to shortcut the foundations, and this is the layer where that
 * pays off: every awkward thing about talking to Laravel Sanctum from a SPA is
 * visible here in about 80 lines, instead of hidden behind an interceptor.
 *
 * ---------------------------------------------------------------------------
 * How Sanctum cookie auth actually works
 * ---------------------------------------------------------------------------
 * Your .env sets SANCTUM_STATEFUL_DOMAINS, so you are in COOKIE mode:
 *
 *   1. GET  /sanctum/csrf-cookie   Laravel sets two cookies:
 *                                    XSRF-TOKEN  (readable by JS, on purpose)
 *                                    laravel_session
 *   2. POST /api/v1/login          must carry header X-XSRF-TOKEN, whose value
 *                                  is the URL-DECODED XSRF-TOKEN cookie
 *   3. Every later request         the session cookie authenticates you.
 *                                  There is no token to store anywhere.
 *
 * Two consequences people trip on:
 *
 * `credentials: 'include'` is mandatory. fetch does NOT send cookies
 * cross-origin by default, and :3000 -> :8000 is cross-origin (the port is
 * part of an origin). Without it you get 401 forever while the cookie sits
 * unused in the browser.
 *
 * You must URL-DECODE the cookie. Laravel percent-encodes the value, and the
 * `=` padding at the end arrives as %3D. Send it raw and Laravel rejects it
 * with 419, which looks like "my login is wrong" but is a mismatched token.
 *
 * ---------------------------------------------------------------------------
 * What the server needs for this to work at all
 * ---------------------------------------------------------------------------
 * config/cors.php:
 *   'paths'            => ['api/*', 'sanctum/csrf-cookie'],
 *   'allowed_origins'  => ['http://192.168.1.35:3000'],   // exact, no *
 *   'supports_credentials' => true,                       // without this the
 *                                                         // browser discards
 *                                                         // the response
 *
 * `allowed_origins => ['*']` is INVALID with credentials. The browser refuses
 * a wildcard when cookies are involved, and the error it prints talks about
 * Access-Control-Allow-Origin rather than about credentials.
 *
 * Cookies ignore the port, so :3000 and :8000 on 192.168.1.35 are same-site -
 * SameSite=Lax is fine here. That is luck, not design: deploy the SPA to a
 * different HOST and you need SameSite=None + HTTPS.
 */
import { env, AUTH_MODE, PROXY_TARGET } from './env'
import { getToken } from '@/features/auth/token'

/** An error that carries the HTTP status and Laravel's validation bag. */
export class ApiError extends Error {
  readonly status: number
  /** Laravel 422 shape: { field: ["message", ...] } */
  readonly errors: Record<string, string[]>

  constructor(status: number, message: string, errors: Record<string, string[]> = {}) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.errors = errors
  }

  /** First message for one field, for rendering under an input. */
  fieldError(field: string): string | undefined {
    return this.errors[field]?.[0]
  }
}

function readCookie(name: string): string | undefined {
  const hit = document.cookie.split('; ').find((row) => row.startsWith(`${name}=`))
  // decodeURIComponent is the whole point - see the header note on 419.
  return hit ? decodeURIComponent(hit.slice(name.length + 1)) : undefined
}

/**
 * Asks Laravel to set the CSRF cookie. Safe to call more than once; it is a
 * cheap GET. Must happen before the first state-changing request (login,
 * logout, any POST/PUT/DELETE).
 */
export async function csrf(): Promise<void> {
  // Pointless in token mode - there is no session cookie to protect, and the
  // request would just be a wasted round trip on every login.
  if (AUTH_MODE === 'token') return

  await fetch(`${env.apiBaseUrl}/sanctum/csrf-cookie`, {
    credentials: 'include',
  })
}

interface RequestOptions {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE'
  body?: unknown
  /** Pass a signal so a component can cancel on unmount. */
  signal?: AbortSignal
}

export async function request<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const { method = 'GET', body, signal } = options

  const headers: Record<string, string> = {
    Accept: 'application/json',
    // Makes Laravel return JSON validation errors instead of a redirect.
    'X-Requested-With': 'XMLHttpRequest',
  }

  if (body !== undefined) headers['Content-Type'] = 'application/json'

  // Exactly one auth mechanism per request - never both. See AUTH_MODE.
  if (AUTH_MODE === 'token') {
    const token = getToken()
    if (token) headers['Authorization'] = `Bearer ${token}`
  } else {
    const xsrf = readCookie('XSRF-TOKEN')
    if (xsrf) headers['X-XSRF-TOKEN'] = xsrf
  }

  /* Dev-only: say what credential (if any) is going out with this request.
   *
   * "401 on every authenticated route" has two very different causes, and
   * nothing on screen tells them apart:
   *
   *   nothing sent  -> the FRONTEND is not attaching a credential
   *   something sent but still 401 -> the SERVER is rejecting it
   *
   * Printing it splits the problem in half before you start guessing. */
  if (import.meta.env.DEV) {
    const sent =
      AUTH_MODE === 'token'
        ? headers['Authorization']
          ? `Bearer ${headers['Authorization'].slice(7, 19)}...`
          : 'NOTHING (no token stored)'
        : document.cookie.includes('XSRF-TOKEN') || document.cookie.length > 0
          ? `cookies: ${
              document.cookie
                .split('; ')
                .map((c) => c.split('=')[0])
                .join(', ') || '(none readable)'
            }`
          : 'NOTHING (no cookies at all)'

    console.debug(
      `%c[http]%c ${method} ${path} - sending ${sent}`,
      'color:#64748b;font-weight:bold',
      'color:inherit',
    )
  }

  const response = await fetch(`${env.apiUrl}${path}`, {
    method,
    headers,
    // Cookies are only wanted in cookie mode. Sending them alongside a
    // bearer token is the mixed-mode trap described in env.ts.
    credentials: AUTH_MODE === 'cookie' ? 'include' : 'same-origin',
    signal,
    body: body === undefined ? undefined : JSON.stringify(body),
  })

  // 204 No Content has no body; .json() on it throws.
  const text = await response.text()
  const data: unknown = text ? JSON.parse(text) : null

  if (!response.ok) {
    const payload = (data ?? {}) as {
      message?: string
      errors?: Record<string, string[]>
    }
    throw new ApiError(
      response.status,
      payload.message ?? describeStatus(response.status, path),
      payload.errors ?? {},
    )
  }

  return data as T
}

/**
 * Laravel does not always send a `message`, and the browser's own text
 * ("Unprocessable Content") tells you nothing about what to do. These map the
 * statuses you will actually hit to the thing that is actually wrong.
 */
function describeStatus(status: number, path: string): string {
  switch (status) {
    case 401:
      return 'Not authenticated. The session cookie is missing or expired.'
    case 403:
      return 'Authenticated, but not allowed to do this.'
    case 404:
      return `No route for ${env.apiUrl}${path}. Check routes/api.php and the /api/v1 prefix.`
    case 405:
      return `Wrong HTTP method for ${path}. The route exists but not for this verb.`
    case 419:
      return 'CSRF token mismatch. Call csrf() first, and check the cookie is URL-decoded.'
    case 422:
      return 'Validation failed.'
    case 500:
      return 'Server error. Check storage/logs/laravel.log.'
    case 502:
    case 503:
    case 504:
      /* In PROXY MODE these almost never come from Laravel - they come from
       * Vite, which could not reach the backend it was told to forward to.
       *
       * This is the single most misleading status in this setup: the URL in
       * the console is your own origin (localhost:3000), so nothing on screen
       * points at the address that actually refused the connection. */
      return PROXY_TARGET
        ? `Vite could not reach ${PROXY_TARGET} (${status}). This is a NETWORK ` +
            `problem, not a login one - Laravel is down, or not listening on ` +
            `that address. Open ${PROXY_TARGET} in a browser tab to check, and ` +
            `look at the Vite terminal for ECONNREFUSED.`
        : `The server is unreachable (${status}).`
    default:
      return `Request failed with status ${status}.`
  }
}
