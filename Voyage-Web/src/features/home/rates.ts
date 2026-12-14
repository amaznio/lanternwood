import type { RateEntry, InfoRow, Rate } from '@/content/types'
import type { Rates } from '@/services/serverStatus'

const times = (multiplier: number) => `${multiplier}x`

/** The rates to show: each entry takes the server's rate it names when that is known, and its own value otherwise. */
export function resolveRates(entries: readonly RateEntry[], live: Rates | null): Rate[] {
  return entries.map(({ live: key, ...rate }) => (key && live ? { ...rate, value: times(live[key]) } : rate))
}

/** The info rows to show: the one that names the rates takes them from the server when they are known. */
export function resolveInfoRows(rows: readonly InfoRow[], live: Rates | null): InfoRow[] {
  return rows.map(({ live: key, ...row }) =>
    key === 'rates' && live ? { ...row, detail: [live.exp, live.meso, live.drop].map(times).join(' / ') } : row,
  )
}
