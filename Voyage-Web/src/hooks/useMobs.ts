import { useAsync, type Loaded } from './useAsync'
import type { Mob, MobDrop, MobService } from '@/services/mobs'

/** Every monster in the database. */
export function useMobList(service: MobService): Loaded<Mob[]> {
  return useAsync((signal) => service.list(signal), [service])
}

/** What one monster drops (nothing is asked while none is picked). */
export function useMobDrops(service: MobService, mobId: number | null): Loaded<MobDrop[]> {
  return useAsync((signal) => (mobId === null ? Promise.resolve([]) : service.drops(mobId, signal)), [service, mobId])
}
