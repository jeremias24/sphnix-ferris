/**
 * The only file that knows the Items endpoints exist.
 *
 * Matched to routes/api.php (all auth:sanctum):
 *
 *   GET    /api/v1/items                 list, filtered + paginated
 *   GET    /api/v1/items/options         categories, UoMs, tracking types
 *   GET    /api/v1/items/{id}
 *   POST   /api/v1/items
 *   PUT    /api/v1/items/{id}
 *   DELETE /api/v1/items/{id}            soft delete; 422 with stock on hand
 *   PATCH  /api/v1/items/{id}/restore
 */
import { csrf, request } from '@/lib/http'
import type {
  Item,
  ItemInput,
  ItemListParams,
  ItemOptions,
  Paginated,
} from '@/types/item'

export function listItems(params: ItemListParams, signal?: AbortSignal) {
  const query = new URLSearchParams()
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== '') query.set(key, String(value))
  }

  return request<Paginated<Item>>(`/items?${query}`, { signal })
}

export async function getItemOptions(signal?: AbortSignal): Promise<ItemOptions> {
  return (await request<{ data: ItemOptions }>('/items/options', { signal })).data
}

export async function getItem(id: number, signal?: AbortSignal): Promise<Item> {
  return (await request<{ data: Item }>(`/items/${id}`, { signal })).data
}

export async function createItem(input: ItemInput): Promise<Item> {
  await csrf()
  return (await request<{ data: Item }>('/items', { method: 'POST', body: input })).data
}

export async function updateItem(id: number, input: ItemInput): Promise<Item> {
  await csrf()
  return (await request<{ data: Item }>(`/items/${id}`, { method: 'PUT', body: input }))
    .data
}

export async function deleteItem(id: number): Promise<void> {
  await csrf()
  await request<{ message: string }>(`/items/${id}`, { method: 'DELETE' })
}

export async function restoreItem(id: number): Promise<Item> {
  await csrf()
  return (await request<{ data: Item }>(`/items/${id}/restore`, { method: 'PATCH' })).data
}
