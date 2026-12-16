import { useAsync, type Loaded } from './useAsync'
import type { RankedCharacter, RankingService } from '@/services/rankings'

/** The characters, best first. */
export function useRankings(service: RankingService): Loaded<RankedCharacter[]> {
  return useAsync((signal) => service.list(signal), [service])
}
