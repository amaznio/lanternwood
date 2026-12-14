import type { Rate } from '@/content/types'

/** A big number with its unit and a line under it. */
export function Stat({ value, unit, blurb }: Rate) {
  return (
    <div className="flex min-w-0 flex-[1_1_150px] flex-col gap-1 py-1.5">
      <p className="flex items-baseline gap-1.5">
        <span className="text-[44px] leading-none font-extrabold text-foreground">{value}</span>
        <span className="text-[17px] font-bold text-foreground">{unit}</span>
      </p>
      <p className="caption text-muted-foreground">{blurb}</p>
    </div>
  )
}
