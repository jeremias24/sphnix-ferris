/// <reference types="vite/client" />

/**
 * Types for your own VITE_* values.
 *
 * Without this, `import.meta.env.VITE_API_URL` is `any` - so a typo like
 * VITE_API_URI compiles happily and hands you `undefined` at runtime.
 *
 * NOTE: there is deliberately NO `interface ImportMeta` block here.
 * Declaring one REPLACES Vite's, which is where DEV, PROD, MODE and BASE_URL
 * come from - and `import.meta.env.DEV` then stops compiling. Augmenting only
 * ImportMetaEnv lets TypeScript MERGE these into Vite's definition.
 */
interface ImportMetaEnv {
  readonly VITE_APP_NAME: string
  readonly VITE_APP_ENV: 'local' | 'staging' | 'production'
  readonly VITE_API_BASE_URL: string
  readonly VITE_API_URL: string
  readonly VITE_API_PROXY_TARGET?: string
  readonly VITE_USE_MOCK_AUTH?: 'true' | 'false'
  readonly VITE_AUTH_MODE?: 'cookie' | 'token'
}
