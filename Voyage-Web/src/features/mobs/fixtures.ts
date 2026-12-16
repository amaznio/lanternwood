import type { Mob, MobService } from '@/services/mobs'
import { SIGNED_OUT, type AccountService } from '@/services/account'

/** A small database and a signed-out visitor, for the pages' tests. */
export const mobs: Mob[] = [
  { id: 2, name: 'Snail', level: 1, boss: false, spawns: [{ mapId: 40, map: 'Maple Road: Snail Hunting Ground I', count: 40 }] },
  { id: 9, name: 'Orange Mushroom', level: 8, boss: false, spawns: [{ mapId: 1, map: 'Hidden Street: Mushroom Garden', count: 15 }, { mapId: 2, map: 'Rainbow Street: Dangerous Forest', count: 12 }, { mapId: 3, map: 'Victoria Road: Kerning', count: 3 }] },
]
export const service: MobService = {
  list: async () => mobs,
  drops: async (id) => (id === 2 ? [{ item: 4000001, name: 'Snail Shell', chance: 600000, min: 1, max: 1, quest: false }, { item: 0, name: 'Mesos', chance: 400000, min: 4, max: 6, quest: false }] : []),
  imageUrl: () => null,
  iconUrl: () => null,
}
export const account: AccountService = { session: async () => SIGNED_OUT, login: async () => {}, register: async () => {}, logout: async () => {} }
