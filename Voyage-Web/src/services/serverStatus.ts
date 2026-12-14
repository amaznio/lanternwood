/** The server's rate multipliers: 3 means 3x. */
export interface Rates {
  exp: number
  meso: number
  drop: number
}

/** What the page shows about the server right now. Each part is null when it can't be known. */
export interface ServerStatus {
  online: number | null
  rates: Rates | null
}

export const UNKNOWN_STATUS: ServerStatus = { online: null, rates: null }

const isMultiplier = (value: unknown): value is number => typeof value === 'number' && Number.isFinite(value) && value > 0

function parseRates(value: unknown): Rates | null {
  if (typeof value !== 'object' || value === null) return null
  const { exp, meso, drop } = value as Record<string, unknown>
  return isMultiplier(exp) && isMultiplier(meso) && isMultiplier(drop) ? { exp, meso, drop } : null
}

/** Where the page gets the server's status from: the one thing the homepage needs from the game. */
export interface ServerStatusService {
  fetch(signal?: AbortSignal): Promise<ServerStatus>
}

/** Reads the status from an address that answers `{ "online": number }`. */
export class HttpServerStatusService implements ServerStatusService {
  constructor(private readonly url: string) {}

  async fetch(signal?: AbortSignal): Promise<ServerStatus> {
    const response = await fetch(this.url, { signal, cache: 'no-store' })
    if (!response.ok) throw new Error(`The status address answered ${response.status}.`)
    const body: unknown = await response.json()
    const fields = typeof body === 'object' && body !== null ? (body as Record<string, unknown>) : {}
    const { online } = fields
    return { online: typeof online === 'number' && Number.isFinite(online) ? online : null, rates: parseRates(fields.rates) }
  }
}

/** The status when no address is set: nothing is known. */
export class UnknownServerStatusService implements ServerStatusService {
  async fetch(): Promise<ServerStatus> {
    return UNKNOWN_STATUS
  }
}
