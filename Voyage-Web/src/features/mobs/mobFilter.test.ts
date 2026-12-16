import { describe, expect, it } from 'vitest'
import type { Mob } from '@/services/mobs'
import { filterMobs, NO_FILTERS, sortMobs, totalSpawns } from './mobFilter'

const mob = (id: number, name: string, level: number, over: Partial<Mob> = {}): Mob => ({ id, name, level, boss: false, spawns: [{ mapId: 1, map: 'A', count: 2 }], ...over })
const mobs = [mob(1, 'Snail', 1), mob(2, 'Pig', 7), mob(3, 'Zakum', 50, { boss: true }), mob(4, 'Unused', 9, { spawns: [] })]

describe('filterMobs', () => {
  it('hides the monsters no map has, unless asked not to', () => {
    expect(filterMobs(mobs, NO_FILTERS).map((m) => m.id)).toEqual([1, 2, 3])
    expect(filterMobs(mobs, { ...NO_FILTERS, onMapsOnly: false })).toHaveLength(4)
  })

  it('matches a name in part, in any case, or an id', () => {
    expect(filterMobs(mobs, { ...NO_FILTERS, query: 'SNA' }).map((m) => m.id)).toEqual([1])
    expect(filterMobs(mobs, { ...NO_FILTERS, query: '2' }).map((m) => m.id)).toEqual([2])
  })

  it('keeps the levels asked for, with either end open', () => {
    expect(filterMobs(mobs, { ...NO_FILTERS, minLevel: '5' }).map((m) => m.id)).toEqual([2, 3])
    expect(filterMobs(mobs, { ...NO_FILTERS, maxLevel: '7' }).map((m) => m.id)).toEqual([1, 2])
    expect(filterMobs(mobs, { ...NO_FILTERS, minLevel: 'x' })).toHaveLength(3)
  })

  it('can keep only the bosses', () => {
    expect(filterMobs(mobs, { ...NO_FILTERS, bossesOnly: true }).map((m) => m.id)).toEqual([3])
  })
})

describe('sortMobs', () => {
  it('sorts by level or by name, either way', () => {
    expect(sortMobs(mobs, { key: 'level', direction: 'desc' }).map((m) => m.id)).toEqual([3, 4, 2, 1])
    expect(sortMobs(mobs, { key: 'name', direction: 'asc' }).map((m) => m.id)).toEqual([2, 1, 4, 3])
  })
})

describe('totalSpawns', () => {
  it('adds up what the maps have', () => {
    expect(totalSpawns(mob(1, 'x', 1, { spawns: [{ mapId: 1, map: 'A', count: 2 }, { mapId: 2, map: 'B', count: 5 }] }))).toBe(7)
  })
})
