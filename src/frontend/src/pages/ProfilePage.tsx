/**
 * The signed-in user's details. Read-only: accounts live in the WMS
 * (sphnix_wms.users) and are managed there; the one thing changeable from
 * this app is the password.
 */
import { Link } from 'react-router'
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/card/Card'
import { useAuth } from '@/features/auth/useAuth'
import { initials } from '@/lib/utils'

export function ProfilePage() {
  const { state } = useAuth()
  const user = state.status === 'authenticated' ? state.user : null

  if (!user) return null

  return (
    <div className="max-w-2xl space-y-6">
      <h1 className="text-2xl font-semibold">Profile</h1>

      <Card>
        <CardHeader>
          <div className="flex items-center gap-4">
            <span aria-hidden className="avatar avatar-lg">
              {initials(user.name)}
            </span>
            <div className="min-w-0">
              <CardTitle className="truncate">{user.name}</CardTitle>
              <CardDescription className="truncate">{user.email}</CardDescription>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          <dl className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-3 text-sm">
            <dt className="text-muted-foreground">Username</dt>
            <dd className="truncate">{user.username ?? '-'}</dd>
            <dt className="text-muted-foreground">Email</dt>
            <dd className="truncate">{user.email}</dd>
            <dt className="text-muted-foreground">Member since</dt>
            <dd>{user.createdAt ?? '-'}</dd>
          </dl>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Password</CardTitle>
          <CardDescription>
            Name, username and email are managed in the WMS. Your password can be changed
            here.
          </CardDescription>
          <CardAction>
            <Link to="/change-password" className="btn btn-outline btn-sm">
              Change password
            </Link>
          </CardAction>
        </CardHeader>
      </Card>
    </div>
  )
}
