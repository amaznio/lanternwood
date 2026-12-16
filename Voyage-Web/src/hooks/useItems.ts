import { useAsync, type Loaded } from './useAsync'
import type { ItemDetail, ItemService, ItemSummary } from '@/services/items'

/** Every item in the database. */
export function useItemList(service: ItemService): Loaded<ItemSummary[]> {
  return useAsync((signal) => service.list(signal), [service])
}

/** One item's facts (null when there is no such item). */
export function useItem(service: ItemService, itemId: number): Loaded<ItemDetail | null> {
  return useAsync((signal) => service.info(itemId, signal), [service, itemId])
}
