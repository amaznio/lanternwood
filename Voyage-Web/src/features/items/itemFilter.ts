import type { ItemSummary } from '@/services/items'

export interface ItemFilters {
  /** Part of an item's name, or its id. */
  query: string
  /** Equip, Use, Set-up, Etc or Cash; empty for all. */
  kind: string
  /** A finer sort of the kind; empty for all. */
  type: string
  /** The levels wanted; a blank end is open. */
  minLevel: string
  maxLevel: string
  /** Where it comes from: dropped by monsters, sold in shops. With both ticked, either will do. */
  dropped: boolean
  sold: boolean
}

export const NO_ITEM_FILTERS: ItemFilters = { query: '', kind: '', type: '', minLevel: '', maxLevel: '', dropped: false, sold: false }

export type ItemSortKey = 'name' | 'level' | 'id'
export interface ItemSort {
  key: ItemSortKey
  direction: 'asc' | 'desc'
}

/** The kinds, in the order the game numbers them. */
export const KINDS = ['Equip', 'Use', 'Set-up', 'Etc', 'Cash'] as const

const bound = (value: string): number | null => (value.trim() === '' || Number.isNaN(Number(value)) ? null : Number(value))

/** The items that match every filter. */
export function filterItems(items: readonly ItemSummary[], f: ItemFilters): ItemSummary[] {
  const query = f.query.trim().toLowerCase()
  const min = bound(f.minLevel)
  const max = bound(f.maxLevel)
  return items.filter((i) =>
    (query === '' || i.name.toLowerCase().includes(query) || String(i.id) === query) &&
    (f.kind === '' || i.kind === f.kind) &&
    (f.type === '' || i.type === f.type) &&
    (min === null || i.level >= min) &&
    (max === null || i.level <= max) &&
    (!(f.dropped || f.sold) || (f.dropped && i.mobs > 0) || (f.sold && i.shops > 0)),
  )
}

/** The items in the order asked for; the name, then the id, break a tie. */
export function sortItems(items: readonly ItemSummary[], { key, direction }: ItemSort): ItemSummary[] {
  const sign = direction === 'asc' ? 1 : -1
  const byName = (a: ItemSummary, b: ItemSummary) => a.name.localeCompare(b.name) || a.id - b.id
  return [...items].sort((a, b) => sign * (key === 'level' ? a.level - b.level || byName(a, b) : key === 'id' ? a.id - b.id : byName(a, b)))
}

/** The sorts of item a kind has (all of them when none is picked), by name. */
export function typesOf(items: readonly ItemSummary[], kind: string): string[] {
  return [...new Set(items.filter((i) => kind === '' || i.kind === kind).map((i) => i.type))].sort((a, b) => a.localeCompare(b))
}
