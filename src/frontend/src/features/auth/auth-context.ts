/**
 * The context object and its value type.
 *
 * Separated from the provider ON PURPOSE. React Fast Refresh only hot-updates
 * a file that exports components and nothing else - put the context, the hook
 * and the provider in one file and every edit to it does a FULL PAGE RELOAD,
 * losing whatever state you were debugging.
 *
 * Three small files, and editing the provider hot-reloads properly.
 */
import { createContext } from 'react'
import type { AuthState, LoginCredentials } from '@/types/auth'

export interface AuthContextValue {
  state: AuthState
  /** Resolves on success, throws ApiError on failure. */
  login: (credentials: LoginCredentials) => Promise<void>
  logout: () => Promise<void>
}

// null, not `{} as AuthContextValue`. The cast would compile and then crash in
// a component rendered outside the provider; null lets useAuth say so clearly.
export const AuthContext = createContext<AuthContextValue | null>(null)
