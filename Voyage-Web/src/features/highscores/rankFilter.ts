import type { RankedCharacter } from '@/services/rankings'

export interface RankFilters {
  /** Part of a character's name. */
  query: string
  /** A job's name; empty for all. */
  job: string
}

export const NO_RANK_FILTERS: RankFilters = { query: '', job: '' }

/** The characters that match, in the order given (their rank stays the one they have among all). */
export function filterRanked(characters: readonly RankedCharacter[], { query, job }: RankFilters): RankedCharacter[] {
  const q = query.trim().toLowerCase()
  return characters.filter((c) => (q === '' || c.name.toLowerCase().includes(q)) && (job === '' || c.job === job))
}

/** The jobs the characters have, by name. */
export function jobsOf(characters: readonly RankedCharacter[]): string[] {
  return [...new Set(characters.map((c) => c.job).filter((j) => j !== ''))].sort((a, b) => a.localeCompare(b))
}
