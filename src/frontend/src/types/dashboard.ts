/**
 * GET /dashboard (backend DashboardController). Quantities are strings and
 * money is integer centavos, same rules as types/item.ts.
 */

export interface DashboardKpis {
  activeItems: number
  needsReorder: number
  outOfStock: number
  stockValueCentavos: number
}

export interface ReorderRow {
  id: number
  sku: string
  name: string
  uom: { code: string; precision: number }
  onHand: string
  reorderPoint: string
  reorderQty: string
  minStock: string
  maxStock: string | null
}

export interface CategoryValue {
  name: string
  items: number
  valueCentavos: number
}

export interface ActivityRow {
  id: number
  /** created, updated, deleted, approved, posted ... - written by sphnix too. */
  action: string
  subjectType: string
  subjectId: number
  userName: string | null
  /** "2026-10-19 12:45:52", server local time. */
  createdAt: string
}

export interface Dashboard {
  kpis: DashboardKpis
  needsReorder: ReorderRow[]
  byCategory: CategoryValue[]
  recentActivity: ActivityRow[]
}
