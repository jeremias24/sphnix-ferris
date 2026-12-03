/**
 * Shapes coming back from Laravel.
 *
 * These are a CONTRACT YOU ARE ASSERTING, not something TypeScript verifies.
 * `request<User>(...)` tells the compiler to trust you; nothing checks the
 * real JSON at runtime. So when a field is missing at 2am, the error appears
 * wherever you read it, not where it arrived.
 *
 * Adjust these to match your actual UserResource. Guessing them is how you
 * end up with `user.name` being undefined on screen.
 */

export interface User {
  id: number
  name: string
  email: string
  /** Optional: the mock user has none. UserResource always sends them. */
  username?: string
  /** "m/d/Y h:i:s A" from UserResource. */
  createdAt?: string | null
  // Add what your API really returns, e.g.:
  // employee_no: string;
  // roles: string[];
  // permissions: string[];
}

/**
 * ───────────────────────────────────────────────────────────────────────────
 * CHANGE THIS ONE LINE to switch between username and email login.
 * ───────────────────────────────────────────────────────────────────────────
 *
 * Laravel's own scaffolding uses `email`; plenty of real systems use
 * `username`. Whichever your AuthController validates, put it here and the
 * form field, its label, the posted JSON key and the mock all follow.
 *
 * Changing the input's `type` to "text" is NOT enough on its own - the type
 * controls the keyboard and browser validation, not the key that gets posted.
 * Laravel then answers "The username field is required", which reads like a
 * frontend bug and is really a key mismatch.
 *
 * `npm run check:api` tells you which field your API wants, by posting an
 * empty body and reading the 422 back.
 */
export const IDENTIFIER = 'username' as const satisfies keyof typeof IDENTIFIER_META

/**
 * Label and input type, looked up rather than compared.
 *
 * `IDENTIFIER === 'email' ? ... : ...` looks like the obvious way to write
 * this and does not compile: TypeScript narrows IDENTIFIER to one literal and
 * then rejects the comparison with the other as "no overlap" - and it would
 * break again, the other way round, the moment you flipped the constant.
 *
 * Indexing a map has no comparison in it, so changing IDENTIFIER above is
 * genuinely the only edit needed.
 */
const IDENTIFIER_META = {
  username: { label: 'Username', inputType: 'text' },
  email: { label: 'Email', inputType: 'email' },
} as const

/** 'Username' or 'Email' - the visible label, derived not duplicated. */
export const IDENTIFIER_LABEL = IDENTIFIER_META[IDENTIFIER].label

/**
 * The input's `type`. It drives the mobile keyboard and the browser's OWN
 * validation - a username field typed as "email" is rejected by the browser
 * before your code ever runs, with a tooltip instead of your error styling.
 */
export const IDENTIFIER_INPUT_TYPE = IDENTIFIER_META[IDENTIFIER].inputType

/**
 * What POST /login expects.
 *
 * A MAPPED TYPE over IDENTIFIER, so the shape follows the constant above.
 * Write `credentials.email` while IDENTIFIER is 'username' and it fails to
 * compile - which is the point: the mismatch is caught at build time instead
 * of as a 422 at runtime.
 */
export type LoginCredentials = {
  [K in typeof IDENTIFIER]: string
} & {
  password: string
  remember?: boolean
}

/**
 * What POST /change-password expects. snake_case because Laravel validates
 * these exact keys - `confirmed` looks for `password_confirmation`.
 */
export interface ChangePasswordInput {
  current_password: string
  password: string
  password_confirmation: string
}

/**
 * Mirrors ChangePasswordRequest on the backend, so the user sees the rules
 * before submitting. The server still enforces them; this is only the hint.
 */
export const PASSWORD_RULES_HINT =
  'At least 12 characters, with upper and lower case letters and a number.'

/**
 * One field, four states - not three booleans.
 *
 * With `isLoading`, `isAuthenticated` and `user` as separate flags you can
 * represent nonsense: loading AND authenticated, or authenticated with a null
 * user. Then you write `if (isLoading) ... else if (user) ...` and the
 * impossible combinations become bugs you cannot reproduce.
 *
 * A single union makes them unrepresentable. The compiler then forces you to
 * handle each real case, and narrows `user` to non-null inside 'authenticated'.
 */
export type AuthState =
  /** Checking for an existing session on first load. */
  | { status: 'checking' }
  /** Checked, nobody is signed in. */
  | { status: 'anonymous' }
  /** A login request is in flight. */
  | { status: 'authenticating' }
  | { status: 'authenticated'; user: User }
  /** Login was attempted and rejected. `error` is for display. */
  | { status: 'error'; error: string; errors: Record<string, string[]> }
