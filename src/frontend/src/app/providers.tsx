/**
 * Every app-wide context in one place, in one order.
 *
 * Order matters: a provider can only be read by components BELOW it. Keeping
 * them here rather than nesting them in main.tsx means the nesting is visible
 * and reviewable, and adding a theme or toast provider later is one line in a
 * known place.
 */
import type { ReactNode } from 'react'
import { Toaster } from '@/components/toast/Toaster'
import { AuthProvider } from '@/features/auth/AuthProvider'

export function AppProviders({ children }: { children: ReactNode }) {
  return (
    <Toaster>
      <AuthProvider>{children}</AuthProvider>
    </Toaster>
  )
}
