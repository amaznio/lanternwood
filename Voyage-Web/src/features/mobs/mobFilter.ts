import type { Mob } from '@/services/mobs'

export interface MobFilters {
  /** Part of a monster's name. */
  query: string
  /** The levels wanted; a blank end is open. */
  minLevel: string
  maxLevel: string
  bossesOnly: boolean
  /** Hide the monsters no map has (they are in the data, not in the world). */
  onMapsOnly: boolean
}

export const NO_FILTERS: MobFilters = { query: '', minLevel: '', maxLevel: '', bossesOnly: false, onMapsOnly: true }

export type SortKey = 'level' | 'name'
export interface Sort {
  key: SortKey
  direction: 'asc' | 'desc'
}

const bound = (value: string): number | null => (value.trim() === '' || Number.isNaN(Number(value)) ? null : Number(value))

/** The monsters that match every filter. */
export function filterMobs(mobs: readonly Mob[], f: MobFilters): Mob[] {
  const query = f.query.trim().toLowerCase()
  const min = bound(f.minLevel)
  const max = bound(f.maxLevel)
  return mobs.filter((m) =>
    (query === '' || m.name.toLowerCase().includes(query) || String(m.id) === query) &&
    (min === null || m.level >= min) &&
    (max === null || m.level <= max) &&
    (!f.bossesOnly || m.boss) &&
    (!f.onMapsOnly || m.spawns.length > 0),
  )
}

/** The monsters in the order asked for; the other of name and level breaks a tie. */
export function sortMobs(mobs: readonly Mob[], { key, direction }: Sort): Mob[] {
  const sign = direction === 'asc' ? 1 : -1
  const byName = (a: Mob, b: Mob) => a.name.localeCompare(b.name)
  return [...mobs].sort((a, b) => sign * (key === 'level' ? a.level - b.level || byName(a, b) : byName(a, b) || a.level - b.level))
}

/** How many monsters of a map there are in all of the world, for the table's "on N maps". */
export const totalSpawns = (mob: Mob): number => mob.spawns.reduce((sum, s) => sum + s.count, 0)
