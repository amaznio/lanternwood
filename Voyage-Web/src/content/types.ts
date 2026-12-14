import type { LinkItem } from '@/config/types'

export type { LinkItem }

/** A picture the page shows; without a source a placeholder frame stands in, with the label for screen readers. */
export interface Picture {
  src?: string
  alt: string
}

export type NavEntry =
  | ({ kind: 'link' } & LinkItem)
  | { kind: 'menu'; label: string; items: LinkItem[] }

export interface Rate {
  value: string
  unit: string
  blurb: string
}

/**
 * A rate on the page. `live` names the server rate it shows when the server reports one; `value` is shown until then
 * (and for a rate the server doesn't report, such as crafting).
 */
export interface RateEntry extends Rate {
  live?: 'exp' | 'meso' | 'drop'
}

export interface Feature {
  title: string
  description: string
  art: Picture
}

export interface GameplayEntry {
  title: string
  description: string
  highlights: string[]
  picture: Picture
  caption?: string
}

export interface Step {
  title: string
  description: string
}

export interface InfoRow {
  term: string
  detail: string
  /** Set in the mono face: for values that read like codes (a version, a date). */
  mono?: boolean
  /** `rates` shows the server's EXP / Meso / Drop when it reports them; `detail` is shown until then. */
  live?: 'rates'
}
