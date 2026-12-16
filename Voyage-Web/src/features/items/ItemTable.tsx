import { ArrowDown, ArrowUp } from 'lucide-react'
import { PixelImage } from '@/components/primitives/PixelImage'
import { Tag } from '@/components/primitives/Tag'
import { cn } from '@/lib/utils'
import type { ItemService, ItemSummary } from '@/services/items'
import type { ItemSort, ItemSortKey } from './itemFilter'
import { itemPath } from './paths'

interface ItemTableProps {
  items: readonly ItemSummary[]
  service: ItemService
  sort: ItemSort
  onSort: (key: ItemSortKey) => void
}

function SortHead({ label, field, sort, onSort, className }: { label: string; field: ItemSortKey; sort: ItemSort; onSort: (key: ItemSortKey) => void; className?: string }) {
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

/** Where an item comes from, in a few words ("Dropped by 3, sold in 2 shops"). */
export function sourcesOf({ mobs, shops }: ItemSummary): string {
  const parts = [mobs > 0 && `${mobs} ${mobs === 1 ? 'monster' : 'monsters'}`, shops > 0 && `${shops} ${shops === 1 ? 'shop' : 'shops'}`].filter(Boolean)
  return parts.join(', ')
}

/** The items, a row each: its icon, name, sort, level and where it comes from. Rows are cards on a phone. */
export function ItemTable({ items, service, sort, onSort }: ItemTableProps) {
  return (
    <table className="w-full border-collapse text-left max-md:block">
      <thead className="max-md:block">
        <tr className="border-b border-border max-md:flex max-md:gap-6">
          <SortHead label="Item" field="name" sort={sort} onSort={onSort} />
          <SortHead label="Lv" field="level" sort={sort} onSort={onSort} className="w-16 max-md:hidden" />
          <th scope="col" className="label px-3 py-3 text-left text-muted-foreground uppercase max-md:hidden">Comes from</th>
        </tr>
      </thead>
      <tbody className="max-md:block">
        {items.map((item) => (
          <tr key={item.id} onClick={() => window.location.assign(itemPath(item.id))} className="cursor-pointer border-b border-border hover:bg-accent/50 max-md:flex max-md:flex-col max-md:gap-2 max-md:p-3 max-md:last:border-0">
            <td className="px-3 py-2.5 max-md:p-0">
              <div className="flex items-center gap-3">
                <PixelImage src={service.iconUrl(item.id)} className="size-10 flex-none" />
                <div className="flex flex-col items-start">
                  <a href={itemPath(item.id)} className="body-paper inline-flex min-h-8 items-center font-extrabold text-foreground underline underline-offset-2 outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring">{item.name}</a>
                  <span className="caption text-muted-foreground">{item.type}{item.level > 0 && <span className="md:hidden">, level {item.level}</span>}</span>
                </div>
              </div>
            </td>
            <td className="w-16 px-3 py-2.5 max-md:hidden">{item.level > 0 ? item.level : <span className="text-muted-foreground">-</span>}</td>
            <td className="px-3 py-2.5 max-md:p-0">
              {sourcesOf(item) ? <Tag>{sourcesOf(item)}</Tag> : <span className="caption text-muted-foreground">Not dropped or sold</span>}
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  )
}
