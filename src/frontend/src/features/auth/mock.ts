/**
 * A fake backend, so the UI can be built before the API exists.
 *
 * Turn it on with VITE_USE_MOCK_AUTH="true" in .env.
 *
 *   Email:    admin@example.com
 *   Password: password
 *
 * ---------------------------------------------------------------------------
 * Why this is safe to ship in the template
 * ---------------------------------------------------------------------------
 * It is gated on TWO conditions (see env.ts): the flag AND import.meta.env.DEV.
 * `DEV` is false in any production build, and Vite inlines it as a literal
 * `false` - so the bundler removes this entire branch from the output. A
 * production build cannot use mock auth even if someone sets the flag in the
 * deploy environment.
 *
 * That belt-and-braces matters. A mock login that could reach production is an
 * authentication bypass, which is about the worst bug a template could hand
 * you by default.
 *
 * ---------------------------------------------------------------------------
 * Why the session is kept in sessionStorage
 * ---------------------------------------------------------------------------
 * A module-level variable resets on every hot reload, so you would be thrown
 * back to the login screen every time you edited a file - exactly when you are
 * trying to work on a page behind the guard.
 *
 * sessionStorage, not localStorage: it clears when the tab closes, which is
 * closer to how a real session behaves and stops a stale fake user confusing
 * you days later.
 */
import { ApiError } from '@/lib/http'
import { IDENTIFIER, IDENTIFIER_LABEL } from '@/types/auth'
import type { LoginCredentials, User } from '@/types/auth'

const STORAGE_KEY = 'mock-auth-user'

const MOCK_USER: User = {
  id: 1,
  name: 'Dev User',
  email: 'admin@example.com',
}

/** Follows IDENTIFIER, so the mock accepts whatever the real API would. */
const VALID = {
  identifier: IDENTIFIER === 'username' ? 'admin' : 'admin@example.com',
  password: 'password',
}

/** A small delay so loading states are visible instead of instant. */
function delay(ms = 400) {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

export async function mockLogin(credentials: LoginCredentials): Promise<User> {
  await delay()

  const given = (credentials as unknown as Record<string, string>)[IDENTIFIER]

  if (given !== VALID.identifier || credentials.password !== VALID.password) {
    // Shaped like a real Laravel 422 so the form's error rendering is
    // exercised properly - if the mock always succeeded, you would never see
    // your own error states until production.
    //
    // The message deliberately matches Laravel's auth.failed string, which
    // makes it INDISTINGUISHABLE from a real rejection on screen. The tell is
    // the [config] banner in the console: mock=true means this is the mock.
    throw new ApiError(422, 'Validation failed.', {
      [IDENTIFIER]: [
        `These credentials do not match our records. ` +
          `(mock: expecting ${IDENTIFIER_LABEL.toLowerCase()} "${VALID.identifier}" / password "password")`,
      ],
    })
  }

  sessionStorage.setItem(STORAGE_KEY, JSON.stringify(MOCK_USER))
  return MOCK_USER
}

export async function mockLogout(): Promise<void> {
  await delay(150)
  sessionStorage.removeItem(STORAGE_KEY)
}

export async function mockMe(): Promise<User> {
  await delay(200)

  const stored = sessionStorage.getItem(STORAGE_KEY)
  if (!stored) {
    // 401 is the EXPECTED answer for a visitor who is not signed in, and
    // AuthProvider treats it as 'anonymous' rather than an error.
    throw new ApiError(401, 'Unauthenticated.')
  }

  return JSON.parse(stored) as User
}
