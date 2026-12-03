/**
 * The route table. One file that answers "what URLs does this app have?".
 *
 * Note the import: `react-router`, NOT `react-router-dom`.
 *
 * As of v8 the DOM bindings live in `react-router` itself.
 * `react-router-dom` stopped at 7.x and now only re-exports v7 - so a
 * tutorial telling you to install it leaves you a major version behind
 * without any error to tell you so.
 *
 * ---------------------------------------------------------------------------
 * The shape: layout routes
 * ---------------------------------------------------------------------------
 * A route with an `element` but no `path` is a LAYOUT route - it wraps its
 * children without adding a URL segment. That is what lets one <RequireAuth />
 * protect a whole group instead of wrapping every page:
 *
 *   /                 RequireAuth -> AppLayout -> DashboardPage
 *   /items            RequireAuth -> AppLayout -> ItemsPage
 *   /login            RedirectIfAuthenticated -> LoginPage
 *
 * Adding a protected page is one entry in the children array. Forgetting to
 * protect it is not possible, because protection comes from position in the
 * tree rather than from remembering a wrapper.
 */
import { createBrowserRouter } from 'react-router'

import { AppLayout } from '@/components/layout/AppLayout'
import { RedirectIfAuthenticated, RequireAuth } from '@/features/auth/RequireAuth'
import { LoginPage } from '@/pages/LoginPage'
import { ChangePasswordPage } from '@/pages/ChangePasswordPage'
import { ProfilePage } from '@/pages/ProfilePage'
import { DashboardPage } from '@/pages/DashboardPage'
import { ItemFormPage } from '@/pages/ItemFormPage'
import { ItemsPage } from '@/pages/ItemsPage'
import { ItemViewPage } from '@/pages/ItemViewPage'
import { NotFoundPage } from '@/pages/NotFoundPage'
import { RouteErrorPage } from '@/pages/RouteErrorPage'

export const router = createBrowserRouter([
  {
    // errorElement catches render errors anywhere below it. Without one the
    // user gets a blank white page and the error only in the console.
    errorElement: <RouteErrorPage />,
    children: [
      /* ── Public ─────────────────────────────────────────────────────── */
      {
        element: <RedirectIfAuthenticated />,
        children: [{ path: '/login', element: <LoginPage /> }],
      },

      /* ── Protected ──────────────────────────────────────────────────── */
      {
        element: <RequireAuth />,
        children: [
          {
            element: <AppLayout />,
            children: [
              { index: true, element: <DashboardPage /> },
              // formMode: 'page' | 'modal' | 'drawer' - how New / Edit open.
              // See components/form-shell/form-mode.ts.
              { path: 'items', element: <ItemsPage formMode="modal" /> },
              // Used by formMode="page"; harmless to keep for the others.
              { path: 'items/new', element: <ItemFormPage /> },
              { path: 'items/:id/edit', element: <ItemFormPage /> },
              // Read-only view; Edit opens the same way as on the list.
              { path: 'items/:id', element: <ItemViewPage formMode="modal" /> },
              { path: 'change-password', element: <ChangePasswordPage /> },
              { path: 'profile', element: <ProfilePage /> },

              // Add protected pages here. They inherit the guard and the
              // shell automatically.
            ],
          },
        ],
      },

      /* ── Catch-all ──────────────────────────────────────────────────── */
      // Deliberately OUTSIDE the guard: an unknown URL should say "not found"
      // rather than bounce a signed-out visitor to a login screen for a page
      // that does not exist.
      { path: '*', element: <NotFoundPage /> },
    ],
  },
])
