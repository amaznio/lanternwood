import { Card } from '@/components/ui/card'
import type { Mob } from '@/services/mobs'
import { totalSpawns } from './mobFilter'

/** Every map a monster is on and how many of it each has. */
export function MapList({ mob }: { mob: Mob }) {
  return (
    <Card className="flex flex-col gap-3 p-4 sm:p-6" aria-labelledby="mob-maps">
      <h2 id="mob-maps" className="h3">Maps</h2>
      {mob.spawns.length === 0 ? <p className="text-muted-foreground">It is not on any map.</p> : (
        <>
          <ul className="flex flex-col">
            {mob.spawns.map((s) => (
              <li key={s.mapId} className="flex items-baseline justify-between gap-4 border-b border-border py-1.5 last:border-0">
                <span>{s.map}</span>
                <span className="font-bold whitespace-nowrap">×{s.count}</span>
              </li>
            ))}
          </ul>
          <p className="caption text-muted-foreground">{totalSpawns(mob)} in all. A number is how many of it a map has at once.</p>
        </>
      )}
    </Card>
  )
}
