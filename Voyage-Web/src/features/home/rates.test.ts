import { describe, expect, it } from 'vitest'
import type { InfoRow, RateEntry } from '@/content/types'
import { resolveInfoRows, resolveRates } from './rates'

const entries: RateEntry[] = [
  { value: '—', unit: 'EXP', live: 'exp', blurb: '' },
  { value: '1x', unit: 'Crafting', blurb: '' },
]
const live = { exp: 3, meso: 2, drop: 4 }

describe('resolveRates', () => {
  it("shows the server's rate where an entry names one, and the entry's own value otherwise", () => {
    expect(resolveRates(entries, live).map((r) => r.value)).toEqual(['3x', '1x'])
  })

  it("falls back to the entry's own value while the rates are unknown", () => {
    expect(resolveRates(entries, null).map((r) => r.value)).toEqual(['—', '1x'])
  })
})

describe('resolveInfoRows', () => {
  const rows: InfoRow[] = [{ term: 'Rates', detail: '— / — / —', live: 'rates' }, { term: 'Content', detail: 'Classic era' }]

  it('fills the rates row from the server and leaves the others alone', () => {
    expect(resolveInfoRows(rows, live).map((r) => r.detail)).toEqual(['3x / 2x / 4x', 'Classic era'])
  })

  it('keeps the written value while the rates are unknown', () => {
    expect(resolveInfoRows(rows, null)[0]?.detail).toBe('— / — / —')
  })
})
