/** Numbers and times, written the same way everywhere. */

const round = (v: number, d: number) =>
  Math.abs(v) >= 100 || d === 0 ? Math.round(v).toLocaleString('en-US') : String(Number(v.toFixed(Math.abs(v) >= 10 ? Math.min(d, 1) : d)))
const none = (v: number | null | undefined): v is null | undefined => v === null || v === undefined || Number.isNaN(v)

export const fmt = {
  /** 1,284 / 12.9K / 4.2M */
  count(v: number | null | undefined) {
    if (none(v)) return '-'
    const a = Math.abs(v)
    return a >= 1e9 ? `${round(v / 1e9, 1)}B` : a >= 1e6 ? `${round(v / 1e6, 1)}M` : a >= 1e4 ? `${round(v / 1e3, 1)}K` : Math.round(v).toLocaleString('en-US')
  },
  bytes(v: number | null | undefined) {
    if (none(v)) return '-'
    const a = Math.abs(v)
    return a >= 1 << 30 ? `${round(v / (1 << 30), 2)} GB` : a >= 1 << 20 ? `${round(v / (1 << 20), 1)} MB` : a >= 1024 ? `${round(v / 1024, 1)} KB` : `${Math.round(v)} B`
  },
  clock: (t: number) => new Date(t).toLocaleTimeString('en-GB', { hour12: false }),
  day: (t: number) => new Date(t).toLocaleString('en-GB', { hour12: false, day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', second: '2-digit' }),
  /** How long: "42 s", "3 min", "2 h 5 min", "3 d 4 h". */
  span(ms: number) {
    const s = Math.max(0, Math.round(ms / 1000))
    if (s < 60) return `${s} s`
    if (s < 3600) return `${Math.floor(s / 60)} min`
    if (s < 86400) return `${Math.floor(s / 3600)} h ${Math.floor((s % 3600) / 60)} min`
    return `${Math.floor(s / 86400)} d ${Math.floor((s % 86400) / 3600)} h`
  },
  ago: (t: number, now = Date.now()) => (now - t < 1500 ? 'just now' : `${fmt.span(now - t)} ago`),
}
