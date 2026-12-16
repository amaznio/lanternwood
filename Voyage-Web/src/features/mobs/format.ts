/** A drop's chance (out of a million) as a percentage: 600000 is "60%", 5 is "0.0005%". */
export function formatChance(chance: number): string {
  const percent = chance / 10_000
  if (percent >= 10) return `${Math.round(percent)}%`
  if (percent >= 1) return `${Number(percent.toFixed(1))}%`
  return `${Number(percent.toPrecision(2))}%`
}

/** How many a drop gives: "1", or "4–6". */
export const formatQuantity = (min: number, max: number): string => (max > min ? `${min}\u2013${max}` : String(min))
