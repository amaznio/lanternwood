import { Coins } from 'lucide-react'
import { PixelImage } from '@/components/primitives/PixelImage'
import { Tag } from '@/components/primitives/Tag'
import { itemPath } from '@/features/items/paths'
import type { Loaded } from '@/hooks/useAsync'
import type { MobDrop, MobService } from '@/services/mobs'
import { formatChance, formatQuantity } from './format'

/** What a monster drops: the item, how many, and the chance (the base chance: the server's drop rate comes on top). */
export function DropList({ drops, service }: { drops: Loaded<MobDrop[]>; service: MobService }) {
  if (drops.status === 'loading') return <p className="text-muted-foreground">Loading the drops…</p>
  if (drops.status === 'failed') return <p role="alert" className="text-destructive">The drops could not be loaded. Try again in a moment.</p>
  if (drops.data.length === 0) return <p className="text-muted-foreground">It drops nothing.</p>
  return (
    <table className="w-full border-collapse text-left">
      <thead>
        <tr className="border-b border-border">
          <th scope="col" className="label py-2 pr-2 text-muted-foreground uppercase">Item</th>
          <th scope="col" className="label px-2 py-2 text-right text-muted-foreground uppercase">Qty</th>
          <th scope="col" className="label py-2 pl-2 text-right text-muted-foreground uppercase">Chance</th>
        </tr>
      </thead>
      <tbody>
        {drops.data.map((drop) => (
          <tr key={`${drop.item}-${drop.min}-${drop.max}-${drop.chance}`} className="border-b border-border last:border-0">
            <td className="py-2 pr-2">
              <div className="flex items-center gap-3">
                {drop.item === 0
                  ? <span aria-hidden="true" className="inline-flex size-9 flex-none items-center justify-center rounded-md bg-placeholder"><Coins className="size-5" /></span>
                  : <PixelImage src={service.iconUrl(drop.item)} className="size-9" />}
                <span className="flex flex-wrap items-center gap-x-2 gap-y-1 font-bold">
                  {drop.item === 0
                    ? drop.name
                    : <a href={itemPath(drop.item)} className="inline-flex min-h-8 items-center text-foreground underline underline-offset-2 outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring">{drop.name}</a>}
                  {drop.quest && <Tag>Quest</Tag>}
                </span>
              </div>
            </td>
            <td className="px-2 py-2 text-right whitespace-nowrap">{formatQuantity(drop.min, drop.max)}</td>
            <td className="py-2 pl-2 text-right font-bold whitespace-nowrap">{formatChance(drop.chance)}</td>
          </tr>
        ))}
      </tbody>
    </table>
  )
}
