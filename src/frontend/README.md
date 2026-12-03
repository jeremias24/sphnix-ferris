# React + TypeScript + Tailwind template

> **In Sphnix Ferris** this app talks to the Laravel for Rust API in `../backend` with
> **bearer tokens** (`VITE_AUTH_MODE="token"`) through the Vite proxy, and runs in Docker.
> See the [root README](../../README.md) to set everything up. The notes below about Laravel
> PHP, Sanctum and cookie mode apply when you point this frontend at a Laravel PHP backend
> instead.

A starter you clone for a new frontend. Opinionated where it saves you time,
plain where you'd rather decide yourself.

**Verified, not asserted:** `tsc -b` passes under `strict` and
`noUncheckedIndexedAccess`, and `npm run build` produces a working bundle.

## Getting started

```powershell
npm install
npm run dev
```

### Signing in without a backend

Set `VITE_USE_MOCK_AUTH="true"` in `.env` (it is off in `.env.example`) and
sign in with:

```
admin@example.com
password
```

That fakes the auth API so you can work on the layout, nav and tables before
the backend exists. A wrong password returns a Laravel-shaped 422, so your
error states get exercised too, and the session is kept in `sessionStorage` so
a hot reload does not throw you back to the login screen.

**It cannot reach production.** The flag is ANDed with `import.meta.env.DEV`,
which Vite inlines as a literal `false` in a build, and `vite.config.ts`
replaces the module with an empty stub at build time. Verified by building with
the flag deliberately set and grepping `dist/` for the credentials: nothing.

Set it to `"false"` (or delete the line) to talk to your real Laravel.

---

It runs with **no `.env` at all** — in development, missing API variables fall
back to `http://127.0.0.1:8000` (what `php artisan serve` gives you) and print
a console warning. So the template starts before you configure anything.

When you are ready to point it somewhere else:

```powershell
copy .env.example .env    # then edit it
```

Then **restart the dev server**. Vite inlines `VITE_*` at build time, so a
running server does not pick up a changed `.env`. `.env` belongs in the project
root, next to `package.json` — not in `src/`.

Production builds do **not** fall back: a missing variable throws, because a
deploy quietly pointing at localhost is worse than one that refuses to start.

Opens on `http://localhost:3000`, and on your LAN IP too (`server.host: true`)
so you can test from a phone.

## Scripts

| Command | What it does |
|---|---|
| `npm run dev` | Dev server |
| `npm run build` | Type-check then build |
| `npm run type-check` | Types only |
| `npm run lint` | oxlint |
| `npm run format` | Prettier, with Tailwind class sorting |
| `npm run check` | All three — run before committing |

## Structure

```
src/
  app/          router.tsx, providers.tsx — how the app is wired
  components/
    data-table/ the reusable DataTable
    layout/     AppLayout — sidebar, header, <Outlet />
    ui/         empty; shadcn generates here
  features/
    auth/       auth-context, AuthProvider, useAuth, api, RequireAuth
  hooks/        useForm and friends
  lib/          env, http, utils — no React in here
  pages/        one file per route
  types/        shared types
```

**Why `features/` and not `components/` for auth.** Grouping by *what it is*
(all contexts together, all api files together) means one change touches five
folders. Grouping by *what it's for* keeps a feature's context, API calls and
guard side by side, so you can delete a feature by deleting a folder. Add
`features/orders/`, `features/inventory/` the same way.

**`lib/` has no React in it.** That's a rule worth keeping: it means anything
in there can be unit-tested without rendering anything.

**Why auth is three files and not one.** React Fast Refresh only hot-updates a
file that exports components *and nothing else*. Put the context, the hook and
the provider together and every edit to that file triggers a **full page
reload** — losing the state you were debugging. Same reason the table's
features live in `table-features.ts` rather than beside `DataTable`. `npm run
lint` catches this if you forget.

## What's wired already

**Auth** — Laravel Sanctum cookie mode. `AuthContext` uses `useReducer` with a
discriminated union (`checking | anonymous | authenticating | authenticated |
error`) so impossible states can't be represented. `lib/http.ts` handles the
CSRF handshake, `credentials: 'include'`, and maps 401/403/419/422 to messages
that say what to actually do.

**Routing** — React Router v8. `RequireAuth` is a *layout route*: protection
comes from position in the tree, so you can't forget to wrap a page. It
redirects rather than rendering login in place, and remembers where you were
heading.

**DataTable** — TanStack Table v9. Sorting, global search, pagination, typed
columns.

**Theme** — CSS variables in `index.css`, named to match what `shadcn init`
generates so the two line up rather than fight.

## Adding a page

1. `src/pages/ThingPage.tsx`
2. Add to `children` under `AppLayout` in `src/app/router.tsx`
3. Add to `NAV_ITEMS` in `src/components/layout/AppLayout.tsx`

## Using the DataTable

```tsx
import { DataTable, createTableColumnHelper } from '@/components/data-table/DataTable'

const columnHelper = createTableColumnHelper<Item>()

const columns = useMemo(() => [
  columnHelper.accessor('sku', { header: 'SKU' }),
  columnHelper.accessor('quantity', {
    header: 'Qty',
    cell: (info) => info.getValue() || 'Out of stock',
  }),
], [])

<DataTable columns={columns} data={items} isLoading={loading} />
```

Use `createTableColumnHelper`, **not** `createColumnHelper` from the package —
v9's version needs a `TFeatures` parameter, and the template's wrapper binds it
for you.

`src/pages/ExampleTablePage.tsx` is a working reference. Delete it when you
don't need it.

### Two ways to make it loop forever

Both are the same mistake and both are in the code comments:

```tsx
<DataTable data={items ?? []} />        // new array every render
const columns = [ ... ]                  // new array every render
```

Memoise the columns (or declare them outside the component), and memoise the
fallback. The table rebuilds on reference change, re-renders, and goes round
again.

## Adding shadcn/ui (optional)

The template works without it — pages use the theme tokens directly, so a
fresh clone runs before you install anything.

```powershell
npx shadcn@latest init
npx shadcn@latest add button input label checkbox alert card table
```

**You get Base UI, not Radix.** Since July 2026 `shadcn init` defaults to Base
UI, built by the people behind Radix, Floating UI and Material UI. Radix is
still supported: `shadcn init -b radix`.

The alias and theme tokens are already set up, so `init` has nothing to change.

## Version notes

These are the things that would otherwise cost you an afternoon, because most
tutorials online still show the old shape.

**`react-router`, not `react-router-dom`.** As of v8 the DOM bindings are in
the main package. `react-router-dom` stopped at 7.x and only re-exports v7 —
install it and you're a major version behind with no error saying so. Needs
React ≥ 19.2.7.

**TanStack Table v9 renamed things:**

| v8 | v9 |
|---|---|
| `useReactTable` | `useTable` |
| `getCoreRowModel: fn` option | a slot inside `tableFeatures({...})` |
| every feature always on | declared explicitly |
| `table.getState()` | `table.state` |
| `sortingFn` | `sortFn` |

A missing feature means the method doesn't exist — `row.getVisibleCells()`
needs `columnVisibilityFeature` registered. That's v9 telling you rather than
shipping dead code. `stockFeatures` turns everything on if you prefer.

**TypeScript 6 deprecated `baseUrl`.** `paths` alone works and resolves
relative to the tsconfig. shadcn's docs still tell you to add `baseUrl`.

**`import.meta.dirname`, not `__dirname`,** in `vite.config.ts`. Vite 8 warns
on the latter.

**`strict` is not in the Vite scaffold.** It's been added here. Without it
every untyped value is silently `any`.

## Deployment note

`createBrowserRouter` uses real URLs, so your server must return `index.html`
for any unmatched path — otherwise refreshing on `/example-table` gives a 404.

nginx:

```nginx
location / {
    try_files $uri $uri/ /index.html;
}
```

## Endpoints

Matched to `routes/api.php`:

| Frontend call | Route | Middleware |
|---|---|---|
| `login()` | `POST /api/v1/login` | public |
| `logout()` | `POST /api/v1/logout` | `auth:sanctum` |
| `verify()` | `POST /api/v1/verify-token` | `auth:sanctum` |

There is **no `GET /user`** in this API — Sanctum's scaffolding provides one and
most tutorials assume it, but it isn't defined. `verify-token` does the job:
behind `auth:sanctum`, so reaching it proves the session, and a 401 means it
does not exist.

It is a **POST**. A GET against a POST-only route returns 405, not 401, and the
provider would read that as "something is broken" rather than "nobody is
signed in".

`VITE_API_URL` must end in `/api/v1`.

## Where is the token in the response?

`extractToken` in `src/features/auth/api.ts` looks for `token`,
`access_token`, `apiToken` or `api_token`, at the top level and inside `user`
and `data`. That covers the shapes Laravel controllers actually produce,
including a token nested in the user resource:

```json
{ "user": { "id": 1, "username": "admin", "apiToken": "7|..." } }
```

If `check:api` step 5 says a login succeeded but found no token, the token is
not in the response **at all** — which usually means the controller set it on
the model (`$user->api_token = ...`) but the API Resource does not expose that
attribute. Setting a property on an Eloquent model does not put it in a
Resource unless the Resource returns it.

The reliable fix is to return it explicitly, alongside the user:

```php
return response()->json([
    'user'     => new AuthResource($user),
    'apiToken' => $user->api_token,
]);
```

## Laravel: login returns 200 but sets nothing

If `npm run check:api` step 6 says **"Login set NO cookies and returned NO
token"**, the frontend is not involved. `AuthController::login` is verifying
credentials and returning the user without establishing anything that
identifies the next request.

Pick one of these two.

### Cookie mode (Sanctum SPA — recommended)

API routes have **no session middleware by default**. The `api` middleware
group does not include `StartSession`, so `Auth::login()` has nowhere to
persist and no cookie is ever set. Sanctum fixes this, but only if you enable
it.

Laravel 11/12 — `bootstrap/app.php`:

```php
->withMiddleware(function (Middleware $middleware) {
    $middleware->statefulApi();     // <- this line
})
```

Laravel 10 — `app/Http/Kernel.php`, in the `api` group:

```php
'api' => [
    \Laravel\Sanctum\Http\Middleware\EnsureFrontendRequestsAreStateful::class,
    // ...
],
```

Then the controller must actually log in:

```php
if (! Auth::attempt($request->only('username', 'password'))) {
    return response()->json(['message' => 'Invalid credentials.'], 401);
}

$request->session()->regenerate();   // prevents session fixation
return response()->json(['user' => Auth::user()]);
```

`session()->regenerate()` is not optional — without it an attacker who knew
the pre-login session id keeps a valid session after you authenticate.

### Token mode

```php
if (! Auth::attempt($request->only('username', 'password'))) {
    return response()->json(['message' => 'Invalid credentials.'], 401);
}

$user = Auth::user();
$token = $user->createToken('spa')->plainTextToken;

return response()->json(['user' => $user, 'token' => $token]);
```

Then set `VITE_AUTH_MODE="token"`. Requires the `personal_access_tokens`
table, so run `php artisan migrate` if it is missing.

Cookie mode is safer where you have the choice: an httpOnly cookie cannot be
read by JavaScript, while any token the frontend sends is one an XSS could
steal.

## "Could not reach the API" / 502

This is a NETWORK failure, not an authentication one — the request got no
usable response at all. In proxy mode it almost always means **Vite could not
reach Laravel**.

The misleading part: the URL in the console is your own origin
(`localhost:3000`), so nothing on screen names the address that actually
refused. The error now does:

```
Vite could not reach http://127.0.0.1:8000 (502). This is a NETWORK problem,
not a login one - Laravel is down, or not listening on that address.
```

Three causes, in order:

1. **Laravel is not running.** Open `VITE_API_PROXY_TARGET` in a browser tab.
2. **It is running on a DIFFERENT address.** `php artisan serve` listens on
   `127.0.0.1` only. If you started it with `--host=0.0.0.0` or on a LAN IP
   like `192.168.1.35`, point `VITE_API_PROXY_TARGET` at that same address —
   `127.0.0.1:8000` will refuse the connection.
3. **In Docker**, the container is stopped or port 8000 is not published.

**Look at the Vite dev-server terminal**, not the browser console. A proxy
failure is logged there as `ECONNREFUSED`, and that is the authoritative
message.

## 401 on EVERY authenticated route

If `/verify-token` **and** `/logout` both return 401, no credential is
reaching Laravel at all — and no frontend mode toggle can fix that.

Split the problem in half first. In development every request logs what it
sends:

```
[http] POST /verify-token - sending Bearer 1|secrettoke...
[http] POST /verify-token - sending NOTHING (no token stored)
[http] POST /verify-token - sending cookies: XSRF-TOKEN, laravel_session
```

- **"sending NOTHING"** — the frontend has no credential. In token mode that
  means `/login` returned no recognised token; in cookie mode it means no
  cookie was ever set.
- **Something sent, still 401** — the server is rejecting a credential it was
  given. That is a Laravel problem, not a frontend one.

Then reproduce it outside the browser, which removes every frontend variable:

```powershell
npm run check:api -- --username you --password secret
```

Step 6 logs in, keeps the credentials, and immediately calls `/verify-token`.
If that 401s in Node too, the frontend is not involved at all.

## Reading the console correctly

Not every red line is a bug.

| Console line | Meaning |
|---|---|
| `POST /verify-token 401` **on page load** | Normal. The session check found nobody signed in. Chrome logs 4xx in red; the app treats it as "anonymous". |
| `POST /login 422` | Laravel's **validator** rejected the payload — usually a field-name mismatch, not wrong credentials. |
| `POST /login 401/419` | Credentials rejected, or CSRF mismatch. |
| URLs showing `localhost:3000` | The proxy is on. Good. |
| URLs showing `127.0.0.1:8000` | The proxy is OFF — see the `[config]` banner. |

A 422 on login is the validator, so run:

```powershell
npm run check:api
```

Step 4 posts an empty body, reads the 422 back, and compares the required
fields against what `src/types/auth.ts` actually sends:

```
FAIL  MISMATCH: your API wants "username", the frontend sends "email"
      This is why POST /login returns 422.

      Fix it in src/types/auth.ts:
          export const IDENTIFIER = 'username' as const
```

It works in proxy mode too — it reads `VITE_API_PROXY_TARGET` for the
absolute address, since Node cannot follow a relative URL.

## "Logged out on refresh, and storage is empty"

**Empty Local/Session Storage is CORRECT in cookie mode.** The session lives
in an `httpOnly` cookie, which JavaScript cannot read by design. It appears
under **Application > Cookies**, never under Storage. So an empty Storage pane
tells you nothing on its own.

The real question is what `POST /login` returned. If it returned a **token**
while `VITE_AUTH_MODE="cookie"`, the token is discarded — login looks fine
because the response also carries the user, but nothing identifies you on the
next request, so the session check on refresh 401s.

The app now says so the moment it happens:

```
[auth] POST /login returned a TOKEN, but VITE_AUTH_MODE is "cookie".
The token is being discarded, so the next request is unauthenticated
and you will be logged out on refresh.

Fix: set VITE_AUTH_MODE="token" in .env and restart the dev server.
```

Verified both ways against a token-returning backend:

| `VITE_AUTH_MODE` | Login | After refresh |
|---|---|---|
| `"cookie"` | succeeds | **logged out** |
| `"token"` | succeeds | still signed in |

In token mode you WILL see `auth-token` in sessionStorage — that is the
difference. Cookie mode stores nothing client-side; token mode must.

## "I get logged out right after logging in"

A successful login proves nothing on its own — what matters is whether the
NEXT request is still authenticated. Reproduce it outside the browser:

```powershell
npm run check:api -- --username you --password secret
```

Step 6 logs in, keeps the cookies, and immediately calls `/verify-token`. If
that 401s, the problem is server-side and the frontend is innocent.

In the browser, the console traces every auth transition:

```
[auth] checking --(session/absent)--> 
[auth] anonymous --(login/started)--> 
[auth] authenticating --(login/succeeded)--> 
[auth] authenticated --(session/absent)-->    <- the logout
```

Whatever dispatched that last one is the bug. It comes from the session check
in `AuthProvider`, which runs on mount — so it fires on a page refresh, and in
development on a hot reload too.

Three causes, in order:

**1. Your API is token-based, not cookie-based.** A route named `verify-token`
is a strong hint. If `POST /login` returns a `token`, cookie mode ignores it,
nothing authenticates the next request, and you are signed out. Fix:
`VITE_AUTH_MODE="token"` and restart.

**2. The session is never created.** `SESSION_DRIVER=redis` with
`REDIS_HOST=sphnix-redis` only resolves *inside* Docker. If Laravel runs on
your host, the session store is unreachable and nothing persists. Try
`SESSION_DRIVER=file` temporarily — if the problem disappears, it was redis.

**3. Sanctum never applies the session guard**, because the request origin is
not in `SANCTUM_STATEFUL_DOMAINS`. With the proxy the origin is your Vite
origin (`localhost:3000`), not Laravel's.

Also check `SESSION_SECURE_COOKIE` is not true while you are on plain http —
the browser silently refuses to store a `Secure` cookie over http.

## Username or email login

One line, in `src/types/auth.ts`:

```ts
export const IDENTIFIER = 'username' as const   // or 'email'
```

The form field, its label, its input `type`, the posted JSON key and the mock
all follow. `LoginCredentials` is a mapped type over it, so writing
`credentials.email` while this says `'username'` **fails to compile** — the
mismatch is caught at build time rather than as a 422 at runtime.

Changing the input's `type` to `"text"` is not enough on its own. The type
controls the keyboard and the browser's own validation, not the key that gets
posted. Laravel then answers "The username field is required", which reads
like a frontend bug and is really a key mismatch.

`npm run check:api` tells you which field your API wants, by posting an empty
body and reading the 422 back.

## The mock is indistinguishable on screen — check the console

The mock's rejection message deliberately matches Laravel's own `auth.failed`
string, so **"These credentials do not match our records." looks identical
whether it came from Laravel or from the mock.**

The tell is the `[config]` banner:

```
[config] api=/api/v1  mode=cookie  mock=true  proxy=ON
                                   ^^^^^^^^^ talking to the mock, not Laravel
```

With `mock=true` the only credentials that work are `admin` / `password` (or
`admin@example.com` / `password` when IDENTIFIER is `'email'`). The mock now
says so in the error itself.

Set `VITE_USE_MOCK_AUTH="false"` and restart to talk to real Laravel.

## First: is the proxy actually on?

In development the app prints its effective configuration to the console on
every boot:

```
[config] api=/api/v1  mode=cookie  mock=false  proxy=ON
```

**Read the request URL in the error, not the error text.** If the console
shows requests going to `http://127.0.0.1:8000/...` then the proxy is OFF and
your `.env` is not what you think it is — with the proxy on, the browser only
ever requests `http://localhost:3000/...`, its own origin.

If the banner disagrees with your `.env` file, the file is not being read.
Three causes, in order of likelihood:

1. **The dev server was not restarted.** Vite inlines `VITE_*` at build time.
2. **You edited `.env.example` instead of `.env`.**
3. **`.env` is in the wrong folder.** It belongs next to `package.json`, not
   in `src/`.

## CORS: make it stop existing

The quickest fix is not to configure CORS — it is to stop making cross-origin
requests. Set this in `.env`:

```ini
VITE_API_PROXY_TARGET="http://127.0.0.1:8000"
VITE_API_BASE_URL=""
VITE_API_URL="/api/v1"
```

Vite now forwards `/api` and `/sanctum` to Laravel. The browser only ever
talks to the Vite origin, so every request is **same-origin**: no preflight,
no `Access-Control-Allow-Origin`, no `supports_credentials`, and no
localhost-vs-127.0.0.1 cookie problem. The whole class of error disappears,
because the browser is not making a cross-origin request — Node is, and Node
has no same-origin policy.

This is how Laravel's own Vite integration works, and why a Blade app never
hits any of this.

Verified against a backend sending **zero** CORS headers: login succeeded,
the session survived a reload, and the console showed 0 CORS errors.

You still need `SANCTUM_STATEFUL_DOMAINS=localhost:3000` in Laravel's `.env`.
The proxy uses `changeOrigin: false` deliberately, so Laravel still sees your
real `Origin` header and Sanctum's stateful check still applies.

**The proxy is a dev-server feature.** A production build is static files with
no Vite running, so there you need either real CORS headers or the SPA served
from the same domain as the API — the latter being why this never comes up in
production for most Laravel apps.

### SANCTUM_STATEFUL_DOMAINS is not CORS

These are different systems and fixing one does not fix the other:

| | Does what | Lives in |
|---|---|---|
| `config/cors.php` | Sends `Access-Control-Allow-Origin` | Laravel config |
| `SANCTUM_STATEFUL_DOMAINS` | Treats a request as a session request | Laravel `.env` |

`No 'Access-Control-Allow-Origin' header is present` is **always** the first
row. Adding ports to `SANCTUM_STATEFUL_DOMAINS` cannot change it, because the
browser blocks the response before Sanctum is consulted.

## If you want direct cross-origin anyway

A browser treats these as **different origins**, and both CORS and Sanctum
check them exactly:

```
http://localhost:3000     http://127.0.0.1:3000     http://localhost:3001
```

Different hostname OR different port means a different origin. `localhost` and
`127.0.0.1` both point at your own machine but are not interchangeable here —
and for cookies they are different hosts too, so the session cookie gets
dropped and Sanctum never sees a session.

**Pick one hostname and use it everywhere.** Then make these three agree:

| Where | Must say |
|---|---|
| Browser address bar | `http://localhost:3000` |
| `config/cors.php` → `allowed_origins` | `['http://localhost:3000']` |
| Laravel `.env` → `SANCTUM_STATEFUL_DOMAINS` | `localhost:3000` |

And the frontend's `.env` must use the same hostname:

```ini
VITE_API_BASE_URL="http://localhost:8000"
VITE_API_URL="http://localhost:8000/api/v1"
```

`config/cors.php` also needs:

```php
'paths' => ['api/*', 'sanctum/csrf-cookie'],
'supports_credentials' => true,
```

Then **`php artisan config:clear`**. Laravel caches config, so edits to
`cors.php` or `.env` do nothing until you clear it — the commonest reason a
correct fix appears not to work. In Docker, restart the PHP container too.

On Laravel 11 and 12 `config/cors.php` **does not exist** until you publish
it:

```bash
php artisan config:publish cors
```

If the file is not there, you are editing something that is not being read.

`vite.config.ts` sets `strictPort: true`, so Vite now FAILS if 3000 is taken
rather than silently moving to 3001 and breaking your allow-list.

## Running in Docker (optional)

`Dockerfile` and `docker-compose.yml` run the dev server in a container,
joining your existing `sphnix-network`. Laravel, nginx and redis stay in your
other compose file.

```powershell
docker compose up --build
```

**You do not need this to fix CORS** — that is Laravel configuration and is
identical either way.

Two things that trip people up:

**`VITE_API_URL` is resolved by the BROWSER, not the container.** The browser
runs on your host, outside Docker, so it cannot resolve service names like
`sphnix-nginx`. Use `http://localhost:8000` — the address you actually type.
A service name works if you curl it from inside the container and fails in the
browser, which is a confusing place to end up.

**The anonymous `- /app/node_modules` volume is not optional.** Without it the
source bind mount hides the `node_modules` the image installed, and the
container starts with none.

## Connecting to a real Laravel

```powershell
npm run check:api
npm run check:api -- --email you@example.com --password secret
```

Run this **before** debugging in the browser. Node has no CORS, so it reaches
the server even when Chrome refuses to — which separates "the server is wrong"
from "CORS is wrong", two failures that look identical in DevTools.

It reports five things:

1. Is the server reachable at all
2. Does `/sanctum/csrf-cookie` exist (cookie mode) or 404 (token mode)
3. Are the CORS headers right for a browser
4. **Which fields `/login` actually requires** — it posts an empty body and
   reads the 422 back, so you learn the field names without valid credentials
5. With credentials: cookie mode or token mode, and the response shape

Step 4 catches the trap where your login takes a `username` and the frontend
posts `email`. Changing the input's `type` to `"text"` does not change the
posted key — fix it in `src/types/auth.ts` and `LoginPage.tsx`.

Then:

```ini
VITE_USE_MOCK_AUTH="false"
VITE_AUTH_MODE="cookie"      # or "token" — step 5 tells you
VITE_API_BASE_URL="http://192.168.1.35:8000"
VITE_API_URL="http://192.168.1.35:8000/api/v1"
```

Restart the dev server after editing `.env`.

## Cookie or token?

`VITE_AUTH_MODE` is `"cookie"` (default) or `"token"`. Cookie is the default
because `SANCTUM_STATEFUL_DOMAINS` in your Laravel `.env` is what puts Sanctum
into that mode for your frontend origin.

**How to tell which you have:** sign in with the Network tab open and look at
the response to `POST /login`. A `token` field means token mode; a
`Set-Cookie: laravel_session` header and no token means cookie mode.

**Never run both.** Sending a bearer token *and* cookies makes the outcome
depend on Sanctum's guard order, which can differ between your machine and the
server. `http.ts` sends exactly one per request.

Cookie mode is the safer choice where you have it: an httpOnly session cookie
cannot be read by JavaScript, so an XSS cannot steal it. Any token the frontend
can send is a token a script on the page can read.

## Laravel CORS, for the auth to work

`config/cors.php`:

```php
'paths' => ['api/*', 'sanctum/csrf-cookie'],
'allowed_origins' => ['http://localhost:3000'],
'supports_credentials' => true,
```

`supports_credentials => true` is the one always missing. Without it the
browser fetches successfully and then discards the response — the Network tab
shows `200` while your code sees a CORS error. And `allowed_origins => ['*']`
is **invalid** with credentials.
