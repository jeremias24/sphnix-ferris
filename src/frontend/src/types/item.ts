/**
 * Shapes from the Items API (backend ItemResource / ItemRequest).
 *
 * Quantities arrive as STRINGS ("100.0000") on purpose: the backend keeps
 * decimals out of floats. Convert only for display.
 */

export type TrackingType = 'none' | 'lot' | 'serial'

export interface Item {
  id: number
  sku: string
  name: string
  description: string | null
  itemCategoryId: number | null
  category: { id: number; code: string; name: string } | null
  baseUomId: number
  baseUom: { id: number; code: string; name: string; precision: number }
  trackingType: TrackingType
  reorderPoint: string
  reorderQty: string
  minStock: string
  maxStock: string | null
  /** Summed over every location and lot. Sent by list and show only - not
      by create/update responses, hence optional. */
  onHand?: string
  /** The stored value. Use this for anything that calculates. */
  standardCostCentavos: number
  /** Pesos, for display and form inputs only. */
  standardCost: number
  weightKg: string | null
  volumeM3: string | null
  shelfLifeDays: number | null
  isActive: boolean
  createdBy: number | null
  updatedBy: number | null
  createdAt: string | null
  updatedAt: string | null
  deletedAt: string | null
}

/** GET /items/options - everything the form's dropdowns need. */
export interface ItemOptions {
  categories: { id: number; code: string; name: string }[]
  uoms: { id: number; code: string; name: string; precision: number }[]
  trackingTypes: { value: TrackingType; label: string }[]
}

/** POST / PUT /items body. standardCost is pesos; the server stores centavos. */
export interface ItemInput {
  sku: string
  name: string
  description: string | null
  itemCategoryId: number | null
  /** null only before a unit is chosen; the server rejects it. */
  baseUomId: number | null
  trackingType: TrackingType
  reorderPoint: number | null
  reorderQty: number | null
  minStock: number | null
  maxStock: number | null
  standardCost: number | null
  weightKg: number | null
  volumeM3: number | null
  shelfLifeDays: number | null
  isActive: boolean
}

/** Query string for GET /items. Keys are snake_case, as Laravel reads them. */
export interface ItemListParams {
  search?: string
  item_category_id?: number
  active?: 0 | 1
  trashed?: 'with' | 'only'
  per_page?: number
}

/** Laravel's paginated resource collection. */
export interface Paginated<T> {
  data: T[]
  meta: { current_page: number; last_page: number; per_page: number; total: number }
}
