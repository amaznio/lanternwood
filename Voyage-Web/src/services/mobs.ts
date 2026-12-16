/** A map a monster spawns on, and how many of it the map has. */
export interface MobSpawn {
  mapId: number
  map: string
  count: number
}

/** A monster of the game, as the database lists it. */
export interface Mob {
  id: number
  name: string
  level: number
  boss: boolean
  spawns: MobSpawn[]
}

/** One thing a monster may drop: `chance` is out of a million; mesos are item 0. */
export interface MobDrop {
  item: number
  name: string
  chance: number
  min: number
  max: number
  quest: boolean
}

/** Where the monster database comes from: the list, and one monster's drops. */
export interface MobService {
  list(signal?: AbortSignal): Promise<Mob[]>
  drops(mobId: number, signal?: AbortSignal): Promise<MobDrop[]>
  /** The address of a monster's picture, and of an item's icon (null when there is no database). */
  imageUrl(mobId: number): string | null
  iconUrl(itemId: number): string | null
}

type Record_ = Record<string, unknown>
const isRecord = (value: unknown): value is Record_ => typeof value === 'object' && value !== null
const int = (value: unknown, fallback = 0): number => (typeof value === 'number' && Number.isFinite(value) ? value : fallback)
const text = (value: unknown): string => (typeof value === 'string' ? value : '')
const items = (value: unknown): Record_[] => (Array.isArray(value) ? value.filter(isRecord) : [])

export function parseMobs(body: unknown): Mob[] {
  return items(isRecord(body) ? body.mobs : null)
    .map((m) => ({
      id: int(m.id),
      name: text(m.name),
      level: int(m.level),
      boss: m.boss === true,
      spawns: items(m.maps).map((s) => ({ mapId: int(s.id), map: text(s.name), count: int(s.count) })),
    }))
    .filter((m) => m.id > 0 && m.name !== '')
}

export function parseDrops(body: unknown): MobDrop[] {
  return items(isRecord(body) ? body.drops : null).map((d) => ({
    item: int(d.item),
    name: text(d.name),
    chance: int(d.chance),
    min: int(d.min, 1),
    max: int(d.max, 1),
    quest: d.quest === true,
  }))
}

/** Reads the database from an address (see `SiteConfig.mobsUrl`). */
export class HttpMobService implements MobService {
  constructor(private readonly url: string) {}

  private async get(path: string, signal?: AbortSignal): Promise<unknown> {
    const response = await fetch(`${this.url}${path}`, { signal })
    if (!response.ok) throw new Error(`The monster database answered ${response.status}.`)
    return response.json()
  }

  async list(signal?: AbortSignal): Promise<Mob[]> {
    return parseMobs(await this.get('', signal))
  }

  async drops(mobId: number, signal?: AbortSignal): Promise<MobDrop[]> {
    return parseDrops(await this.get(`/drops?id=${mobId}`, signal))
  }

  imageUrl(mobId: number): string {
    return `${this.url}/image?id=${mobId}`
  }

  iconUrl(itemId: number): string {
    return `${this.url}/icon?id=${itemId}`
  }
}

/** The service of a site with no database: nothing is listed. */
export class NoMobService implements MobService {
  async list(): Promise<Mob[]> {
    throw new Error('There is no monster database.')
  }

  async drops(): Promise<MobDrop[]> {
    return []
  }

  imageUrl(): null {
    return null
  }

  iconUrl(): null {
    return null
  }
}
