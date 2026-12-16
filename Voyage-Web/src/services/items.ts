/** An item as the database lists it: where it comes from is a count here, the facts are on its own page. */
export interface ItemSummary {
  id: number
  name: string
  /** Equip, Use, Set-up, Etc or Cash. */
  kind: string
  /** What sort of one: a hat, a one-handed sword; the kind when there is no finer sort. */
  type: string
  /** The level it needs (equipment only; 0 otherwise). */
  level: number
  /** How many monsters drop it, and how many shops sell it. */
  mobs: number
  shops: number
}

export interface ItemStat {
  label: string
  value: number
}

export interface ItemRequirements {
  level: number
  str: number
  dex: number
  int: number
  luk: number
  fame: number
  /** The jobs it is for ("Warrior, Thief"), empty when it is for all. */
  jobs: string
}

export interface ItemDrop {
  mobId: number
  mob: string
  mobLevel: number
  chance: number
  min: number
  max: number
  quest: boolean
}

export interface ItemShop {
  npcId: number
  npc: string
  price: number
}

/** One item's own page: what it is, what it does, what it needs, and where it comes from. */
export interface ItemDetail {
  id: number
  name: string
  kind: string
  type: string
  description: string
  /** Upgrade slots (equipment), or null. */
  slots: number | null
  stats: ItemStat[]
  requires: ItemRequirements | null
  /** What a shop pays for it, or null when it cannot be sold. */
  price: number | null
  cash: boolean
  quest: boolean
  drops: ItemDrop[]
  shops: ItemShop[]
}

/** Where the item database comes from. */
export interface ItemService {
  list(signal?: AbortSignal): Promise<ItemSummary[]>
  info(itemId: number, signal?: AbortSignal): Promise<ItemDetail | null>
  /** The address of an item's icon (null when there is no database). */
  iconUrl(itemId: number): string | null
  /** The address of an NPC's picture (null when there is no database). */
  npcImageUrl(npcId: number): string | null
}

type Rec = Record<string, unknown>
const isRec = (value: unknown): value is Rec => typeof value === 'object' && value !== null
const int = (value: unknown, fallback = 0): number => (typeof value === 'number' && Number.isFinite(value) ? value : fallback)
const text = (value: unknown): string => (typeof value === 'string' ? value : '')
const recs = (value: unknown): Rec[] => (Array.isArray(value) ? value.filter(isRec) : [])

export function parseItems(body: unknown): ItemSummary[] {
  return recs(isRec(body) ? body.items : null)
    .map((i) => ({ id: int(i.id), name: text(i.name), kind: text(i.kind), type: text(i.type), level: int(i.level), mobs: int(i.mobs), shops: int(i.shops) }))
    .filter((i) => i.id > 0 && i.name !== '')
}

export function parseItem(body: unknown): ItemDetail | null {
  if (!isRec(body) || int(body.id) <= 0 || text(body.name) === '') return null
  const needs = isRec(body.requires) && Object.keys(body.requires).length > 0 ? body.requires : null
  return {
    id: int(body.id),
    name: text(body.name),
    kind: text(body.kind),
    type: text(body.type),
    description: text(body.description),
    slots: typeof body.slots === 'number' ? body.slots : null,
    stats: recs(body.stats).map((s) => ({ label: text(s.label), value: int(s.value) })),
    requires: needs && { level: int(needs.level), str: int(needs.str), dex: int(needs.dex), int: int(needs.int), luk: int(needs.luk), fame: int(needs.fame), jobs: text(needs.jobs) },
    price: typeof body.price === 'number' ? body.price : null,
    cash: body.cash === true,
    quest: body.quest === true,
    drops: recs(body.drops).map((d) => ({ mobId: int(d.mob), mob: text(d.name), mobLevel: int(d.level), chance: int(d.chance), min: int(d.min, 1), max: int(d.max, 1), quest: d.quest === true })),
    shops: recs(body.shops).map((s) => ({ npcId: int(s.npc), npc: text(s.name), price: int(s.price) })),
  }
}

/** Reads the database from an address (see `SiteConfig.itemsUrl`). */
export class HttpItemService implements ItemService {
  constructor(private readonly url: string) {}

  async list(signal?: AbortSignal): Promise<ItemSummary[]> {
    const response = await fetch(this.url, { signal })
    if (!response.ok) throw new Error(`The item database answered ${response.status}.`)
    return parseItems(await response.json())
  }

  async info(itemId: number, signal?: AbortSignal): Promise<ItemDetail | null> {
    const response = await fetch(`${this.url}/info?id=${itemId}`, { signal })
    if (response.status === 404) return null
    if (!response.ok) throw new Error(`The item database answered ${response.status}.`)
    return parseItem(await response.json())
  }

  iconUrl(itemId: number): string {
    return `${this.url}/icon?id=${itemId}`
  }

  npcImageUrl(npcId: number): string {
    return `${this.url}/npc?id=${npcId}`
  }
}

/** The service of a site with no database: nothing is listed. */
export class NoItemService implements ItemService {
  async list(): Promise<ItemSummary[]> {
    throw new Error('There is no item database.')
  }

  async info(): Promise<ItemDetail | null> {
    return null
  }

  npcImageUrl(): null {
    return null
  }

  iconUrl(): null {
    return null
  }
}
