/**
 * Route guard. Wrap any route group that needs a signed-in user.
 *
 * This is the router-aware version: instead of rendering the login screen in
 * place, it REDIRECTS, so the URL always reflects what is on screen. That
 * matters more than it looks - without it, a signed-out user on /orders/42
 * sees a login form at the URL /orders/42, and refreshing or sharing that
 * link behaves strangely.
 *
 * It renders <Outlet />, so it is used as a LAYOUT ROUTE:
 *
 *   { element: <RequireAuth />, children: [ ...protected routes ] }
 *
 * One guard for a whole group, rather than wrapping each route.
 */
import { Navigate, Outlet, useLocation } from 'react-router'
import { useAuth } from '@/features/auth/useAuth'

export function RequireAuth() {
  const { state } = useAuth()
  const location = useLocation()

  switch (state.status) {
    // Why 'checking' is a distinct state rather than a boolean:
    //
    // On a hard refresh we have a cookie but not yet a user. Without this
    // branch the guard sees "not authenticated" for one render and redirects
    // a signed-in user to /login - which looks like being randomly logged out
    // and is maddening to reproduce.
    case 'checking':
      return <FullPageSpinner />

    case 'anonymous':
    case 'authenticating':
    case 'error':
      return (
        // `state` carries where they were heading, so LoginPage can send them
        // back after signing in instead of dumping everyone on the dashboard.
        // `replace` keeps /login out of history - otherwise Back lands on the
        // login screen they just left.
        <Navigate to="/login" replace state={{ from: location }} />
      )

    case 'authenticated':
      return <Outlet />
  }
}

/**
 * The mirror image: keeps a signed-in user off /login.
 *
 * Without this, someone already signed in can navigate to /login and see a
 * form that makes no sense for them.
 */
export function RedirectIfAuthenticated() {
  const { state } = useAuth()

  if (state.status === 'checking') return <FullPageSpinner />
  if (state.status === 'authenticated') return <Navigate to="/" replace />

  return <Outlet />
}

function FullPageSpinner() {
  return (
    <div className="bg-muted flex min-h-screen items-center justify-center">
      <div
        role="status"
        aria-label="Loading"
        className="border-muted-foreground/30 border-t-primary size-8 animate-spin rounded-full border-2"
      />
    </div>
  )
}
