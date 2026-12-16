import { formatChance, formatQuantity } from '@/features/mobs/format'
import { mobPath } from '@/features/mobs/paths'
import { PixelImage } from '@/components/primitives/PixelImage'
import { Tag } from '@/components/primitives/Tag'
import type { ItemDetail, ItemService } from '@/services/items'
import type { MobService } from '@/services/mobs'

const link = 'inline-flex min-h-8 items-center font-bold text-foreground underline underline-offset-2 outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring'

/** The monsters that drop the item (each links to its own page), the likeliest first. */
export function DroppedBy({ item, mobs }: { item: ItemDetail; mobs: MobService }) {
  if (item.drops.length === 0) return <p className="text-muted-foreground">No monster drops it.</p>
  return (
    <table className="w-full border-collapse text-left">
      <thead>
        <tr className="border-b border-border">
          <th scope="col" className="label py-2 pr-2 text-muted-foreground uppercase">Monster</th>
          <th scope="col" className="label px-2 py-2 text-right text-muted-foreground uppercase">Qty</th>
          <th scope="col" className="label py-2 pl-2 text-right text-muted-foreground uppercase">Chance</th>
        </tr>
      </thead>
      <tbody>
        {item.drops.map((d) => (
          <tr key={`${d.mobId}-${d.chance}-${d.min}-${d.max}`} className="border-b border-border last:border-0">
            <td className="py-2 pr-2">
              <div className="flex items-center gap-3">
                <PixelImage src={mobs.imageUrl(d.mobId)} className="size-10 flex-none" />
                <div className="flex flex-col items-start">
                  <span className="flex flex-wrap items-center gap-x-2">
                    <a href={mobPath(d.mobId)} className={link}>{d.mob}</a>
                    {d.quest && <Tag>Quest</Tag>}
                  </span>
                  <span className="caption text-muted-foreground">Level {d.mobLevel}</span>
                </div>
              </div>
            </td>
            <td className="px-2 py-2 text-right whitespace-nowrap">{formatQuantity(d.min, d.max)}</td>
            <td className="py-2 pl-2 text-right font-bold whitespace-nowrap">{formatChance(d.chance)}</td>
          </tr>
        ))}
      </tbody>
    </table>
  )
}

/** The shops that sell it: whose, and the price. */
export function SoldIn({ item, service }: { item: ItemDetail; service: ItemService }) {
  if (item.shops.length === 0) return <p className="text-muted-foreground">No shop sells it.</p>
  return (
    <ul>
      {item.shops.map((s, i) => (
        <li key={`${s.npcId}-${i}`} className="flex items-baseline justify-between gap-4 border-b border-border py-2 last:border-0">
          <span className="flex items-center gap-3">
            <PixelImage src={service.npcImageUrl(s.npcId)} className="size-10 flex-none" />
            <span className="font-bold">{s.npc}</span>
          </span>
          <span className="whitespace-nowrap">{s.price.toLocaleString('en')} mesos</span>
        </li>
      ))}
    </ul>
  )
}
