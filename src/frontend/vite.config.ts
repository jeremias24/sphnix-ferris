import fs from 'node:fs'
import path from 'node:path'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { defineConfig, type Plugin } from 'vite'

/**
 * Replaces the mock auth module with an empty stub in production builds.
 *
 * Why this exists: the mock is behind `if (USE_MOCK_AUTH)`, which folds to
 * `false` in a production build, so the main bundle contains none of it and
 * never references it - that part was verified. But Rollup still EMITS the
 * dynamically-imported module as an orphan chunk sitting in dist/, meaning a
 * deploy ships a file containing a username and password that nothing loads.
 *
 * Harmless at runtime, indefensible in a security review. This removes the
 * module from the build outright, so there is nothing to explain.
 */
function stripMockAuth(): Plugin {
  return {
    name: 'strip-mock-auth',
    apply: 'build',
    load(id) {
      if (id.includes('features/auth/mock')) {
        // Valid module, no secrets. Unreachable anyway - the branch that
        // would import it is dead code in a production build.
        return `export const mockLogin = () => { throw new Error('mock auth is not available in production') }
export const mockLogout = mockLogin
export const mockMe = mockLogin`
      }
      return null
    },
  }
}

/**
 * Reads VITE_API_PROXY_TARGET from .env.
 *
 * loadEnv from vite would work too, but this runs before the config object
 * exists and keeps the proxy block readable.
 */
function proxyTarget(): string | undefined {
  // Compose sets this to the nginx service name. Inside the container the
  // .env value (127.0.0.1:8000) would point at the container itself.
  if (process.env.VITE_API_PROXY_TARGET) return process.env.VITE_API_PROXY_TARGET
  try {
    const m = fs
      .readFileSync('.env', 'utf8')
      .match(/^\s*VITE_API_PROXY_TARGET\s*=\s*"?([^"\r\n]+)"?/m)
    return m?.[1]?.trim() || undefined
  } catch {
    return undefined
  }
}

const target = proxyTarget()

export default defineConfig({
  plugins: [react(), tailwindcss(), stripMockAuth()],

  // Vite resolves the IMPORT. tsconfig.app.json resolves the TYPE.
  // Set only one and you get either a red squiggle that builds fine,
  // or a clean editor and a broken build.
  // import.meta.dirname, not __dirname: Vite 8 warns that __dirname is
  // unsupported by its native config loader, which becomes the default in a
  // future major. Most tutorials still show __dirname.
  resolve: {
    alias: { '@': path.resolve(import.meta.dirname, './src') },
  },

  server: {
    // Listen on the LAN so you can open the app from a phone or another
    // machine, and so it works inside a container. Without this Vite binds to
    // loopback only and a published Docker port reaches nothing.
    host: true,
    port: 3000,

    // FAIL if 3000 is taken, instead of quietly moving to 3001.
    //
    // That silent increment is a genuine trap: your CORS allow-list and
    // SANCTUM_STATEFUL_DOMAINS name a port, so a drifting dev server breaks
    // authentication with an error that points at CORS rather than at the
    // port. Better to be told the port is busy and deal with it.
    strictPort: true,

    /*
     * ─── The dev proxy: CORS stops existing ──────────────────────────────
     *
     * Set VITE_API_PROXY_TARGET in .env and Vite forwards /api and /sanctum
     * to your Laravel. The browser then only ever talks to the Vite origin,
     * so every request is SAME-ORIGIN.
     *
     * No preflight. No Access-Control-Allow-Origin. No
     * supports_credentials. No localhost-vs-127.0.0.1 cookie problem. The
     * whole class of error disappears, because the browser is no longer
     * making a cross-origin request at all - Node is, and Node has no
     * same-origin policy.
     *
     * This is how Laravel's own Vite setup works, and why a Blade app never
     * hits any of this.
     *
     * Two consequences worth knowing:
     *
     * `changeOrigin: false` is deliberate. Leaving the Origin and Referer
     * headers intact is what lets Sanctum see your real frontend origin, so
     * SANCTUM_STATEFUL_DOMAINS still needs to list it (localhost:3000).
     * Setting it true rewrites the Host and makes Sanctum's stateful check
     * behave differently for no benefit here.
     *
     * The proxy is a DEV-SERVER feature. A production build is served as
     * static files with no Vite running, so there you still need either
     * real CORS headers or the SPA served from the same domain as the API -
     * the latter being the reason this problem never appears in production
     * for most Laravel apps.
     */
    proxy: target
      ? {
          '/api': { target, changeOrigin: false },
          '/sanctum': { target, changeOrigin: false },
        }
      : undefined,
  },
})
