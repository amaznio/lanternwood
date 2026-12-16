import { ArrowDown, ArrowUp } from 'lucide-react'
import { PixelImage } from '@/components/primitives/PixelImage'
import { Tag } from '@/components/primitives/Tag'
import { cn } from '@/lib/utils'
import type { Mob, MobService } from '@/services/mobs'
import type { Sort, SortKey } from './mobFilter'
import { mobPath } from './paths'

/** How many maps a row names before "and N more": the rest are in the monster's card. */
const MAPS_SHOWN = 2

/** A map's name without its street ("Maple Road: Snail Hunting Ground I" is "Snail Hunting Ground I"). */
export const placeOf = (map: string): string => map.slice(map.indexOf(': ') + 2)

interface MobTableProps {
  mobs: readonly Mob[]
  service: MobService
  sort: Sort
  onSort: (key: SortKey) => void
}

function SortHead({ label, field, sort, onSort, className }: { label: string; field: SortKey; sort: Sort; onSort: (key: SortKey) => void; className?: string }) {
  const active = sort.key === field
  const Arrow = sort.direction === 'asc' ? ArrowUp : ArrowDown
  return (
    <th scope="col" aria-sort={active ? (sort.direction === 'asc' ? 'ascending' : 'descending') : 'none'} className={cn('label px-3 py-1 text-left text-muted-foreground uppercase', className)}>
      <button type="button" onClick={() => onSort(field)} className="label inline-flex min-h-11 items-center gap-1.5 uppercase outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring">
        {label}
        {active && <Arrow aria-hidden="true" className="size-3.5" strokeWidth={2.5} />}
      </button>
    </th>
  )
}

/** The monsters, a row each: its picture, name, level and the maps it is on (with how many of it each map has). */
export function MobTable({ mobs, service, sort, onSort }: MobTableProps) {
  return (
    <div>
      <table className="w-full border-collapse text-left max-md:block">
        <thead className="max-md:block">
          <tr className="border-b border-border max-md:flex max-md:gap-6">
            <SortHead label="Monster" field="name" sort={sort} onSort={onSort} />
            <SortHead label="Lv" field="level" sort={sort} onSort={onSort} className="w-16" />
            <th scope="col" className="label px-3 py-3 text-left text-muted-foreground uppercase max-md:hidden">Maps</th>
          </tr>
        </thead>
        <tbody className="max-md:block">
          {mobs.map((mob) => {
            return (
              <tr key={mob.id} onClick={() => window.location.assign(mobPath(mob.id))} className="cursor-pointer border-b border-border hover:bg-accent/50 max-md:flex max-md:flex-col max-md:gap-2 max-md:p-3 max-md:last:border-0">
                <td className="px-3 py-2.5 max-md:p-0">
                  <div className="flex items-center gap-3">
                    <PixelImage src={service.imageUrl(mob.id)} className="size-14" />
                    <div className="flex flex-col items-start gap-1">
                      <a href={mobPath(mob.id)} className="body-paper inline-flex min-h-8 items-center font-extrabold text-foreground underline underline-offset-2 outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring">
                        {mob.name}
                      </a>
                      <span className="caption text-muted-foreground md:hidden">Level {mob.level}</span>
                      {mob.boss && <Tag solid>Boss</Tag>}
                    </div>
                  </div>
                </td>
                <td className="px-3 py-2.5 align-middle font-bold max-md:hidden">{mob.level}</td>
                <td className="px-3 py-2.5 align-middle max-md:p-0">
                  {mob.spawns.length === 0 ? <span className="text-muted-foreground">Not on any map</span> : (
                    <div className="flex flex-wrap gap-1.5">
                      {mob.spawns.slice(0, MAPS_SHOWN).map((s) => <Tag key={s.mapId} title={s.map}>{placeOf(s.map)} ×{s.count}</Tag>)}
                      {mob.spawns.length > MAPS_SHOWN && <Tag>and {mob.spawns.length - MAPS_SHOWN} more</Tag>}
                    </div>
                  )}
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}
