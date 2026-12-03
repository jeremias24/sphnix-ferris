import { Link } from 'react-router'

export function NotFoundPage() {
  return (
    <div className="bg-muted flex min-h-screen flex-col items-center justify-center gap-3 p-8 text-center">
      <p className="text-muted-foreground text-sm font-medium">404</p>
      <h1 className="text-2xl font-semibold">Page not found</h1>
      <Link to="/" className="text-primary text-sm underline underline-offset-4">
        Back to the dashboard
      </Link>
    </div>
  )
}
