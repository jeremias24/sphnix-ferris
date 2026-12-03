/**
 * Rendered when a route throws. Without an errorElement the user gets a blank
 * white page and the error only in the console.
 */
import { isRouteErrorResponse, useRouteError, Link } from 'react-router'
import { env } from '@/lib/env'

export function RouteErrorPage() {
  const error = useRouteError()

  const title = isRouteErrorResponse(error)
    ? `${error.status} ${error.statusText}`
    : 'Something went wrong'

  return (
    <div className="bg-muted flex min-h-screen flex-col items-center justify-center gap-4 p-8 text-center">
      <h1 className="text-2xl font-semibold">{title}</h1>

      {/* The real message in development only. In production it could leak
          internals, so users get the generic text above. */}
      {env.isDev && error instanceof Error && (
        <pre className="bg-background max-w-2xl overflow-auto rounded-md border p-4 text-left text-xs">
          {error.stack ?? error.message}
        </pre>
      )}

      <Link to="/" className="text-primary text-sm underline underline-offset-4">
        Back to the dashboard
      </Link>
    </div>
  )
}
