import { describe, expect, it } from 'vitest'
import type { ItemSummary } from '@/services/items'
import { filterItems, NO_ITEM_FILTERS, sortItems, typesOf } from './itemFilter'

const item = (id: number, name: string, kind: string, type: string, level: number, mobs = 0, shops = 0): ItemSummary => ({ id, name, kind, type, level, mobs, shops })
const items = [
  item(1302000, 'Sword', 'Equip', 'One-handed sword', 0, 2, 6),
  item(1002000, 'Brown Skullcap', 'Equip', 'Hat', 5, 1, 0),
  item(2000000, 'Red Potion', 'Use', 'Use', 0, 9, 14),
  item(4000001, 'Snail Shell', 'Etc', 'Etc', 0, 3, 0),
]

describe('filterItems', () => {
  it('matches a name in part or an id, and a kind and a sort of one', () => {
    expect(filterItems(items, { ...NO_ITEM_FILTERS, query: 'SKULL' }).map((i) => i.id)).toEqual([1002000])
    expect(filterItems(items, { ...NO_ITEM_FILTERS, query: '2000000' }).map((i) => i.id)).toEqual([2000000])
    expect(filterItems(items, { ...NO_ITEM_FILTERS, kind: 'Equip' })).toHaveLength(2)
    expect(filterItems(items, { ...NO_ITEM_FILTERS, kind: 'Equip', type: 'Hat' }).map((i) => i.id)).toEqual([1002000])
  })

  it('keeps the levels asked for', () => {
    expect(filterItems(items, { ...NO_ITEM_FILTERS, minLevel: '1' }).map((i) => i.id)).toEqual([1002000])
    expect(filterItems(items, { ...NO_ITEM_FILTERS, maxLevel: '4' })).toHaveLength(3)
  })

  it('narrows by where it comes from, either source when both are asked', () => {
    expect(filterItems(items, { ...NO_ITEM_FILTERS, sold: true }).map((i) => i.id)).toEqual([1302000, 2000000])
    expect(filterItems(items, { ...NO_ITEM_FILTERS, dropped: true })).toHaveLength(4)
    expect(filterItems(items, { ...NO_ITEM_FILTERS, dropped: true, sold: true })).toHaveLength(4)
  })
})

describe('sortItems', () => {
  it('sorts by name, level or id, either way', () => {
    expect(sortItems(items, { key: 'name', direction: 'asc' }).map((i) => i.name)).toEqual(['Brown Skullcap', 'Red Potion', 'Snail Shell', 'Sword'])
    expect(sortItems(items, { key: 'level', direction: 'desc' })[0]?.id).toBe(1002000)
    expect(sortItems(items, { key: 'id', direction: 'asc' })[0]?.id).toBe(1002000)
  })
})

describe('typesOf', () => {
  it('lists the sorts of a kind, or of all', () => {
    expect(typesOf(items, 'Equip')).toEqual(['Hat', 'One-handed sword'])
    expect(typesOf(items, '')).toHaveLength(4)
  })
})
