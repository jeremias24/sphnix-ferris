/**
 * Connection doctor. Answers the questions you cannot answer by reading code:
 *
 *   npm run check:api
 *   npm run check:api -- --email you@example.com --password secret
 *
 * It talks to your Laravel directly from Node, and reports:
 *   - is the server reachable at all
 *   - does /sanctum/csrf-cookie exist (cookie mode)
 *   - what does POST /login actually expect, and what does it return
 *   - cookie mode or token mode
 *   - are the CORS headers right for a browser
 *
 * Node has no CORS, so this reaches the server even when the browser refuses
 * to - which is exactly what makes it useful: it separates "the server is
 * wrong" from "CORS is wrong", two failures that look identical in DevTools.
 *
 * Reads VITE_API_BASE_URL and VITE_API_URL from .env. No dependencies.
 */
import { readFileSync } from 'node:fs'

/* ── Config ──────────────────────────────────────────────────────────────── */

function loadEnv() {
  const out = {}
  try {
    for (const line of readFileSync('.env', 'utf8').split('\n')) {
      const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*"?([^"\r\n]*)"?/)
      if (m) out[m[1]] = m[2]
    }
  } catch {
    fail('No .env found. Copy .env.example to .env first.')
  }
  return out
}

const env = loadEnv()

/*
 * Resolve the URLs to test.
 *
 * In PROXY MODE the app uses relative URLs ("" and "/api/v1") because the
 * browser talks to the Vite dev server. Node has no dev server, so it needs
 * the absolute address - which is what VITE_API_PROXY_TARGET holds.
 *
 * An earlier version of this script read the two URL variables directly and
 * simply crashed once the proxy was enabled: exactly when you most need the
 * diagnostic, it stopped working.
 */
const PROXY = env.VITE_API_PROXY_TARGET
const RELATIVE = !env.VITE_API_BASE_URL || env.VITE_API_URL?.startsWith('/')

const BASE = RELATIVE ? PROXY : env.VITE_API_BASE_URL
const API = RELATIVE ? `${PROXY ?? ''}${env.VITE_API_URL ?? ''}` : env.VITE_API_URL


/**
 * What the FRONTEND currently posts, read from src/types/auth.ts.
 *
 * Reading the real source rather than assuming: this script used to hardcode
 * "email" and would tell you to change something you had already changed.
 * A diagnostic that reports stale facts costs more than it saves.
 */
function frontendIdentifier() {
  try {
    const m = readFileSync('src/types/auth.ts', 'utf8').match(
      /export const IDENTIFIER\s*=\s*'([a-z]+)'/,
    )
    return m?.[1]
  } catch {
    return undefined
  }
}

const FRONTEND_FIELD = frontendIdentifier()

const args = process.argv.slice(2)
const argOf = (name) => {
  const i = args.indexOf(`--${name}`)
  return i >= 0 ? args[i + 1] : undefined
}
const EMAIL = argOf('email') ?? argOf('username')
const PASSWORD = argOf('password')

/**
 * The origin to test as. This MUST match what the browser actually sends, and
 * an earlier version of this script hardcoded localhost:3000 - so it happily
 * reported "CORS OK" while the browser was being blocked on localhost:3001.
 *
 * A checker that tests something other than the real thing is worse than no
 * checker, because it sends you looking in the wrong place.
 */
const ORIGIN = argOf('origin') ?? `http://localhost:${argOf('port') ?? '3000'}`


/** Filled in by step 4 — the key your API actually expects. */
let identifierField = 'email'

/* ── Output helpers ──────────────────────────────────────────────────────── */

const ok = (m) => console.log(`  \x1b[32mOK\x1b[0m    ${m}`)
const bad = (m) => console.log(`  \x1b[31mFAIL\x1b[0m  ${m}`)
const warn = (m) => console.log(`  \x1b[33mWARN\x1b[0m  ${m}`)
const info = (m) => console.log(`        ${m}`)
const head = (m) => console.log(`\n\x1b[36m${m}\x1b[0m`)
function fail(m) {
  console.error(`\n${m}\n`)
  process.exit(1)
}

if (!BASE || !API) {
  fail(
    RELATIVE
      ? 'Proxy mode is on but VITE_API_PROXY_TARGET is not set in .env.\n' +
          'Node cannot follow a relative URL - it needs the absolute address\n' +
          'of your Laravel, e.g. VITE_API_PROXY_TARGET="http://127.0.0.1:8000"'
      : 'VITE_API_BASE_URL and VITE_API_URL must be set in .env',
  )
}

if (RELATIVE) {
  console.log(`\n(proxy mode: testing ${BASE} directly, as Vite would forward to)`)
}

console.log(`\nChecking ${API}`)
console.log(`As origin  ${ORIGIN}`)
console.log(`\n(if that is not the URL in your browser's address bar, pass`)
console.log(` --origin http://localhost:3001 — testing the wrong origin gives`)
console.log(` a false OK, which is worse than no check at all)`)

/* localhost and 127.0.0.1 are DIFFERENT ORIGINS to a browser, and different
 * hosts for cookies. Mixing them is the single most common reason a Sanctum
 * setup that "looks right" never authenticates. */
const originHost = new URL(ORIGIN).hostname
const apiHost = new URL(BASE).hostname

// In PROXY MODE the browser never contacts the API directly, so differing
// hostnames are harmless - warning about it here sent you chasing a
// non-problem while the real one was in step 6.
if (!RELATIVE && originHost !== apiHost) {
  console.log(
    `\n  \x1b[33mWARN\x1b[0m  Frontend is "${originHost}" but the API is "${apiHost}".`,
  )
  console.log(`        These are DIFFERENT origins to a browser, even though both`)
  console.log(`        point at your own machine. The request becomes cross-site,`)
  console.log(`        so the session cookie is dropped and Sanctum never sees a`)
  console.log(`        session. Use the SAME hostname on both sides.`)
}

/* ── 1. Reachability ─────────────────────────────────────────────────────── */

head('1. Can Node reach the server?')

let reachable = false
try {
  const r = await fetch(BASE, { signal: AbortSignal.timeout(5000) })
  ok(`${BASE} responded ${r.status}`)
  reachable = true
} catch (e) {
  bad(`Cannot reach ${BASE} — ${e.cause?.code ?? e.message}`)
  info('Is `php artisan serve` running? Is the IP/port right?')
  info('If Laravel is in Docker, the port must be published to the host.')
}

if (!reachable) {
  console.log('\nNothing else can be checked until the server responds.\n')
  process.exit(1)
}

/* ── 2. Cookie mode available? ───────────────────────────────────────────── */

head('2. Is the Sanctum CSRF endpoint there? (cookie mode)')

let cookieModeAvailable = false
let xsrf = null
let sessionCookie = null

try {
  const r = await fetch(`${BASE}/sanctum/csrf-cookie`, {
    headers: { Origin: ORIGIN, Accept: 'application/json' },
  })
  const setCookie = r.headers.getSetCookie?.() ?? []

  if (r.status === 204 || r.status === 200) {
    ok(`/sanctum/csrf-cookie returned ${r.status}`)
    cookieModeAvailable = true

    for (const c of setCookie) {
      if (c.startsWith('XSRF-TOKEN=')) xsrf = decodeURIComponent(c.split(';')[0].slice(11))
      if (/^[a-z_]*session=/i.test(c)) sessionCookie = c.split(';')[0]
    }
    if (xsrf) ok('XSRF-TOKEN cookie received')
    else warn('No XSRF-TOKEN cookie — check SESSION_DRIVER and SANCTUM_STATEFUL_DOMAINS')
  } else {
    warn(`/sanctum/csrf-cookie returned ${r.status} — token mode, probably`)
  }
} catch (e) {
  warn(`Could not call /sanctum/csrf-cookie — ${e.message}`)
}

/* ── 3. CORS, as a browser would see it ──────────────────────────────────── */

head('3. CORS headers (what blocks the browser but not Node)')

try {
  const r = await fetch(`${API}/login`, {
    method: 'OPTIONS',
    headers: {
      Origin: ORIGIN,
      'Access-Control-Request-Method': 'POST',
      'Access-Control-Request-Headers': 'content-type,x-xsrf-token',
    },
  })

  const allowOrigin = r.headers.get('access-control-allow-origin')
  const allowCreds = r.headers.get('access-control-allow-credentials')

  if (!allowOrigin) {
    bad('No Access-Control-Allow-Origin on the preflight')
    info("Add 'api/*' and 'sanctum/csrf-cookie' to paths in config/cors.php")
  } else if (allowOrigin === '*') {
    bad(`Access-Control-Allow-Origin is "*"`)
    info('A wildcard is INVALID with credentials — the browser rejects it.')
    info(`Set allowed_origins to ['${ORIGIN}'] exactly.`)
  } else {
    ok(`Access-Control-Allow-Origin: ${allowOrigin}`)
  }

  if (allowCreds === 'true') {
    ok('Access-Control-Allow-Credentials: true')
  } else {
    bad('Access-Control-Allow-Credentials is not true')
    info("Set 'supports_credentials' => true in config/cors.php")
    info('Without it the browser fetches fine then DISCARDS the response —')
    info('the Network tab shows 200 while your code sees a CORS error.')
  }
} catch (e) {
  warn(`Preflight failed — ${e.message}`)
}

/* ── 4. What does /login expect? ─────────────────────────────────────────── */

head('4. What does POST /login expect?')

// Deliberately empty body: Laravel replies 422 listing the REQUIRED fields,
// which tells us the field names without needing valid credentials.
try {
  const headers = {
    Accept: 'application/json',
    'Content-Type': 'application/json',
    'X-Requested-With': 'XMLHttpRequest',
    Origin: ORIGIN,
  }
  if (xsrf) headers['X-XSRF-TOKEN'] = xsrf
  if (sessionCookie) headers['Cookie'] = sessionCookie

  const r = await fetch(`${API}/login`, {
    method: 'POST',
    headers,
    body: JSON.stringify({}),
  })

  const text = await r.text()
  let body
  try {
    body = JSON.parse(text)
  } catch {
    body = null
  }

  if (r.status === 404) {
    bad(`404 — no route at ${API}/login`)
    info('Check VITE_API_URL ends in /api/v1 and `php artisan route:list`')
  } else if (r.status === 405) {
    bad('405 — the route exists but not for POST')
  } else if (r.status === 419) {
    bad('419 — CSRF token mismatch')
    info('Cookie mode needs the XSRF-TOKEN cookie URL-DECODED into X-XSRF-TOKEN')
  } else if (r.status === 422 && body?.errors) {
    const fields = Object.keys(body.errors)
    // Remember it, so step 5 posts the right key instead of guessing again.
    identifierField = fields.find((f) => f !== 'password') ?? 'email'
    ok(`422 with validation errors — the route works`)
    console.log(`\n        REQUIRED FIELDS: ${fields.join(', ')}`)
    for (const f of fields) info(`  ${f}: ${body.errors[f][0]}`)

    const wanted = fields.find((f) => f !== 'password')

    if (FRONTEND_FIELD && wanted && FRONTEND_FIELD !== wanted) {
      console.log('')
      bad(`MISMATCH: your API wants "${wanted}", the frontend sends "${FRONTEND_FIELD}"`)
      info(`This is why POST /login returns 422.`)
      info(``)
      info(`Fix it in src/types/auth.ts:`)
      info(`    export const IDENTIFIER = '${wanted}' as const`)
      info(`then restart the dev server.`)
    } else if (FRONTEND_FIELD && wanted) {
      ok(`Frontend sends "${FRONTEND_FIELD}" and the API wants "${wanted}" - they match`)
    }
  } else {
    warn(`Unexpected ${r.status}`)
    info(text.slice(0, 300))
  }
} catch (e) {
  bad(`Request failed — ${e.message}`)
}

/* ── 5. A real login, if credentials were given ──────────────────────────── */

if (EMAIL && PASSWORD) {
  head('5. Real login — cookie mode or token mode?')
  info(`posting { ${identifierField}, password }`)

  try {
    const headers = {
      Accept: 'application/json',
      'Content-Type': 'application/json',
      'X-Requested-With': 'XMLHttpRequest',
      Origin: ORIGIN,
    }
    if (xsrf) headers['X-XSRF-TOKEN'] = xsrf
    if (sessionCookie) headers['Cookie'] = sessionCookie

    const r = await fetch(`${API}/login`, {
      method: 'POST',
      headers,
      // Uses the field name discovered in step 4, not a hardcoded "email".
      body: JSON.stringify({ [identifierField]: EMAIL, password: PASSWORD }),
    })

    const text = await r.text()
    let body
    try {
      body = JSON.parse(text)
    } catch {
      body = null
    }

    if (!r.ok) {
      bad(`${r.status} — ${body?.message ?? text.slice(0, 200)}`)
    } else {
      ok(`${r.status} — login succeeded`)

      // Same key set and depths as src/features/auth/api.ts - a controller
      // may put the token inside the user resource rather than at top level.
      const TOKEN_KEYS = ['token', 'access_token', 'apiToken', 'api_token']
      const pick = (o) =>
        o && typeof o === 'object'
          ? TOKEN_KEYS.map((k) => o[k]).find((v) => typeof v === 'string' && v)
          : undefined
      const token =
        pick(body) ?? pick(body?.user) ?? pick(body?.data) ?? pick(body?.data?.user)
      const gotSession = (r.headers.getSetCookie?.() ?? []).some((c) =>
        /session=/i.test(c),
      )

      console.log('')
      if (token) {
        console.log('        \x1b[1mTOKEN MODE\x1b[0m — set VITE_AUTH_MODE="token"')
        info(`token starts: ${String(token).slice(0, 12)}...`)
      } else if (gotSession) {
        console.log('        \x1b[1mCOOKIE MODE\x1b[0m — set VITE_AUTH_MODE="cookie"')
      } else {
        // NOT "cookie mode" just because /sanctum/csrf-cookie exists. That
        // endpoint responds whether or not login actually creates a session,
        // so treating it as proof told you to pick a mode that cannot work.
        bad('NEITHER — login issued no token and set no session cookie.')
        info('Whichever VITE_AUTH_MODE you choose, the next request is')
        info('unauthenticated. This is AuthController::login, not the frontend.')
        if (cookieModeAvailable) {
          info('')
          info('/sanctum/csrf-cookie exists, so Sanctum is installed - but a')
          info('session was still not created. See step 6.')
        }
      }

      console.log('')
      info('Response keys: ' + Object.keys(body ?? {}).join(', '))
      info('Match these against unwrapUser() in src/features/auth/api.ts')

      /* ── 6. Does the session actually STICK? ──────────────────────────
       *
       * This is the check that matters for "I get logged out straight after
       * logging in". A successful login proves nothing on its own - what
       * matters is whether the NEXT request is still authenticated.
       */
      head('6. Does the session survive to the next request?')

      // Collect every cookie the login response set, exactly as a browser
      // would, and replay them.
      const jar = (r.headers.getSetCookie?.() ?? [])
        .map((c) => c.split(';')[0])
        .join('; ')

      if (!jar && !token) {
        bad('Login set NO cookies and returned NO token.')
        info('Nothing identifies you on the next request, so everything after')
        info('login is unauthenticated. The server is not creating a session.')
        info('With SESSION_DRIVER=redis, check Laravel can actually reach redis -')
        info('a REDIS_HOST of a Docker service name does not resolve from the host.')
      } else {
        const verifyHeaders = {
          Accept: 'application/json',
          'Content-Type': 'application/json',
          'X-Requested-With': 'XMLHttpRequest',
          Origin: ORIGIN,
        }
        if (jar) verifyHeaders['Cookie'] = jar
        if (token) verifyHeaders['Authorization'] = `Bearer ${token}`

        const v = await fetch(`${API}/verify-token`, {
          method: 'POST',
          headers: verifyHeaders,
        })

        if (v.ok) {
          ok(`POST /verify-token returned ${v.status} - the session STICKS`)
          if (token && !jar) {
            info('Authenticated by the BEARER TOKEN. Set VITE_AUTH_MODE="token".')
          } else if (jar && !token) {
            info('Authenticated by the SESSION COOKIE. Keep VITE_AUTH_MODE="cookie".')
          } else {
            warn('Both a cookie and a token were sent, so this does not say which')
            info('one authenticated you. Re-run after deciding - see AUTH_MODE.')
          }
        } else {
          bad(`POST /verify-token returned ${v.status} straight after a successful login`)
          console.log('')
          info('THIS is your "logged out immediately" bug, reproduced outside')
          info('the browser - so it is the server, not the frontend.')
          console.log('')
          if (token) {
            info(`A token WAS returned. If the bearer token is rejected too, the`)
            info(`token is not being persisted - check AuthController::login and`)
            info(`that personal_access_tokens exists and is written to.`)
          }
          if (jar) {
            info(`Cookies were set (${jar.split(';').length}) but not accepted back.`)
            info(`Usual causes:`)
            info(`  - SESSION_DRIVER cannot reach its store (redis host unresolvable)`)
            info(`  - the request origin is not in SANCTUM_STATEFUL_DOMAINS, so`)
            info(`    Sanctum never applies the session guard`)
            info(`  - SESSION_SECURE_COOKIE=true while you are on plain http`)
          }
        }
      }
    }
  } catch (e) {
    bad(`Login request failed — ${e.message}`)
  }
} else {
  head('5. Real login — skipped')
  info('Run with credentials to detect cookie vs token mode:')
  info('  npm run check:api -- --email you@example.com --password secret')
  info('  (--username works too; the field name is taken from step 4)')
}

console.log('')
