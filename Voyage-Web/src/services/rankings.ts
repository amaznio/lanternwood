import type { CharacterLookData } from './account'

/** A character as the high scores list it. */
export interface RankedCharacter {
  rank: number
  name: string
  level: number
  exp: number
  job: string
  fame: number
  /** In the game right now. */
  online: boolean
  /** What it looks like (absent when the game did not say). */
  look?: CharacterLookData
}

/** Where the high scores come from. */
export interface RankingService {
  /** The characters, best first. */
  list(signal?: AbortSignal): Promise<RankedCharacter[]>
}

type Rec = Record<string, unknown>
const isRec = (value: unknown): value is Rec => typeof value === 'object' && value !== null
const int = (value: unknown): number => (typeof value === 'number' && Number.isFinite(value) ? value : 0)
const text = (value: unknown): string => (typeof value === 'string' ? value : '')

const num = (value: unknown): number => (typeof value === 'number' && Number.isFinite(value) ? value : 0)

function parseLook(value: unknown): CharacterLookData | undefined {
  if (!isRec(value) || !Array.isArray(value.equips)) return undefined
  return { skin: num(value.skin), hair: num(value.hair), face: num(value.face), gender: num(value.gender), equips: value.equips.filter((e): e is number => typeof e === 'number') }
}

export function parseRankings(body: unknown): RankedCharacter[] {
  const rows = isRec(body) && Array.isArray(body.characters) ? body.characters.filter(isRec) : []
  return rows
    .map((c) => ({ rank: int(c.rank), name: text(c.name), level: int(c.level), exp: int(c.exp), job: text(c.job), fame: int(c.fame), online: c.online === true, look: parseLook(c.look) }))
    .filter((c) => c.rank > 0 && c.name !== '')
}

/** Reads the high scores from an address (see `SiteConfig.rankingsUrl`). */
export class HttpRankingService implements RankingService {
  constructor(private readonly url: string) {}

  async list(signal?: AbortSignal): Promise<RankedCharacter[]> {
    const response = await fetch(this.url, { signal })
    if (!response.ok) throw new Error(`The high scores answered ${response.status}.`)
    return parseRankings(await response.json())
  }
}

/** The service of a site with no high scores. */
export class NoRankingService implements RankingService {
  async list(): Promise<RankedCharacter[]> {
    throw new Error('There are no high scores.')
  }
}
