/**
 * Validated access to the VITE_* values.
 *
 * Why not read import.meta.env directly at each call site:
 *
 * Vite INLINES these at build time - they are not read at runtime. A typo in
 * a name gives you `undefined`, which becomes the string "undefined" inside a
 * URL, and you get a 404 against an address that looks almost right.
 * Centralising it here turns that into one clear message naming the variable.
 *
 * The VITE_ prefix is a SECURITY BOUNDARY, not a naming convention. Anything
 * without it stays on the server. Never rename a secret - an app key, a
 * database password, a payment key - to VITE_* to "make it available": that
 * ships it to every browser that loads your app.
 *
 * ---------------------------------------------------------------------------
 * Why development WARNS and production THROWS
 * ---------------------------------------------------------------------------
 * An earlier version of this file threw in both. That made a fresh clone with
 * no .env fail with a blank white page and an error only in the console -
 * which is a hostile first five minutes for anyone picking up the template.
 *
 * The two cases genuinely differ:
 *
 *   Development - you have not finished setting up yet. A sensible default
 *                 that matches `php artisan serve` lets the app RUN while a
 *                 console warning tells you exactly what to do.
 *
 *   Production  - a missing variable means the deploy is misconfigured and
 *                 every request would silently go to the wrong host. Failing
 *                 loudly at startup is right; quietly pointing at localhost
 *                 is not.
 *
 * The lesson generalises: validation should be strict where a mistake is
 * expensive, and forgiving where it is just unfinished setup.
 */

/** Matches `php artisan serve`, so the template runs before you configure it. */
const DEV_FALLBACKS = {
  VITE_API_BASE_URL: 'http://127.0.0.1:8000',
  VITE_API_URL: 'http://127.0.0.1:8000/api/v1',
} as const

function read(name: keyof typeof DEV_FALLBACKS, value: string | undefined): string {
  // An explicitly EMPTY value means "same origin" - you are using the Vite
  // dev proxy, so requests go to /api/v1 on the Vite server itself. That is
  // different from the variable being absent, which is why this checks for
  // undefined rather than falsiness.
  if (value === '') return ''

  if (value) return value

  if (import.meta.env.DEV) {
    const fallback = DEV_FALLBACKS[name]
    // console.warn, not an exception: the app keeps working and you get told.
    console.warn(
      `[env] ${name} is not set - falling back to ${fallback}\n` +
        `Copy .env.example to .env in the project root, then RESTART the dev ` +
        `server (Vite inlines these at build time, so .env is not hot-reloaded).`,
    )
    return fallback
  }

  // Production: fail loudly rather than ship a build pointing at localhost.
  throw new Error(
    `Missing ${name}. Set it in the environment used for this build - Vite ` +
      `inlines VITE_* at BUILD time, so setting it on the server afterwards ` +
      `has no effect. Rebuild with the variable present.`,
  )
}

export const env = {
  appName: import.meta.env.VITE_APP_NAME ?? 'App',

  /** The server root, with no /api suffix. Used for /sanctum/csrf-cookie. */
  apiBaseUrl: read('VITE_API_BASE_URL', import.meta.env.VITE_API_BASE_URL),

  /** Where your API routes live, e.g. http://127.0.0.1:8000/api/v1 */
  apiUrl: read('VITE_API_URL', import.meta.env.VITE_API_URL),

  /** Vite's own flag, not from .env. True under `npm run dev`. */
  isDev: import.meta.env.DEV,
} as const

/**
 * Fake the auth API so the UI works with no backend running.
 *
 * A STANDALONE const, not a property on `env`, and that detail is the whole
 * trick. Vite inlines import.meta.env.DEV as a literal `false` in a production
 * build, so this folds to `false` at module level and Rollup can see that any
 * `if (USE_MOCK_AUTH)` block is dead code.
 *
 * As a property of an object it does NOT fold - the bundler cannot prove
 * nobody reads `env.useMockAuth` dynamically, so the mock module survives into
 * the bundle. That was measured, not assumed: the first attempt left
 * "admin@example.com" sitting in the production JavaScript.
 *
 * Two conditions deliberately: setting the flag in a production environment
 * still cannot turn it on. A mock login reachable in production is an
 * authentication bypass, which is the worst thing a template could ship.
 */
/**
 * 'cookie' = Sanctum SPA session (CSRF handshake, no token stored)
 * 'token'  = Sanctum personal access token (Authorization: Bearer ...)
 *
 * Default is 'cookie', because SANCTUM_STATEFUL_DOMAINS being set in your
 * Laravel .env is what puts Sanctum into that mode for your frontend origin.
 *
 * Do NOT try to run both. Sending a bearer token AND cookies makes the result
 * depend on Sanctum's guard order, which can differ between your machine and
 * the server - the worst kind of bug to chase.
 *
 * How to tell which you have: sign in with the Network tab open and look at
 * the response to POST /login. A `token` field means token mode. A
 * `Set-Cookie: laravel_session` header and no token means cookie mode.
 */
export const AUTH_MODE: 'cookie' | 'token' =
  import.meta.env.VITE_AUTH_MODE === 'token' ? 'token' : 'cookie'

/**
 * The address Vite forwards /api to, if proxy mode is on.
 *
 * Exposed to the app ONLY so error messages can name it. In proxy mode the
 * browser requests /api/v1/..., so a connection failure shows your own origin
 * in the console and says nothing about which backend refused.
 */
export const PROXY_TARGET = import.meta.env.VITE_API_PROXY_TARGET ?? ''

export const USE_MOCK_AUTH =
  import.meta.env.DEV && import.meta.env.VITE_USE_MOCK_AUTH === 'true'

/* ── Dev-only startup banner ───────────────────────────────────────────────
 *
 * Prints the configuration that is ACTUALLY in effect, every time the app
 * boots in development.
 *
 * This exists because `.env` problems are invisible: Vite inlines these at
 * BUILD time, so an un-restarted dev server, a `.env` in the wrong folder, or
 * edits made to `.env.example` by mistake all produce an app running happily
 * on stale values with nothing to indicate it. You then debug the server while
 * the frontend is the thing that is wrong.
 *
 * If the banner disagrees with your .env file, the .env file is not being
 * read - restart the dev server before changing anything else.
 */
if (import.meta.env.DEV) {
  const sameOrigin = env.apiUrl.startsWith('/')

  console.info(
    `%c[config]%c api=${env.apiUrl || '(same origin)'}  mode=${AUTH_MODE}` +
      `  mock=${USE_MOCK_AUTH}  proxy=${sameOrigin ? 'ON' : 'OFF'}`,
    'color:#0ea5e9;font-weight:bold',
    'color:inherit',
  )

  if (!sameOrigin) {
    console.info(
      `%c[config]%c Requests go DIRECTLY to ${env.apiBaseUrl} - a different ` +
        `origin from this page, so CORS applies and config/cors.php must allow ` +
        `${location.origin} with supports_credentials => true.\n` +
        `To bypass CORS entirely, set in .env:\n` +
        `  VITE_API_PROXY_TARGET="${env.apiBaseUrl}"\n` +
        `  VITE_API_BASE_URL=""\n` +
        `  VITE_API_URL="/api/v1"\n` +
        `then RESTART the dev server.`,
      'color:#f59e0b;font-weight:bold',
      'color:inherit',
    )
  }
}
