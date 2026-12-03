/**
 * The only file that knows the dashboard endpoint exists.
 *
 *   GET /api/v1/dashboard     KPIs, reorder list, value by category, activity
 *
 * Cached for one minute on the server: stock is moved in sphnix, which
 * cannot tell this app's cache to drop it.
 */
import { request } from '@/lib/http'
import type { Dashboard } from '@/types/dashboard'

export async function getDashboard(signal?: AbortSignal): Promise<Dashboard> {
  return (await request<{ data: Dashboard }>('/dashboard', { signal })).data
}
