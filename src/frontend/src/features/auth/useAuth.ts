/**
 * The consumer hook.
 *
 * Always ship one of these alongside a context rather than exporting the
 * context itself:
 *   - the null check lives in one place
 *   - the error names the actual mistake, instead of surfacing later as
 *     "Cannot read properties of null (reading 'state')"
 *   - callers import one thing, not two
 */
import { useContext } from 'react'
import { AuthContext, type AuthContextValue } from '@/features/auth/auth-context'

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext)
  if (!context) {
    throw new Error('useAuth must be used inside <AuthProvider>')
  }
  return context
}
