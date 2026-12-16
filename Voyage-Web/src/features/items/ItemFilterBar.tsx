import { useId } from 'react'
import { FormField } from '@/components/primitives/FormField'
import { Pick } from '@/components/primitives/Pick'
import { Checkbox } from '@/components/ui/checkbox'
import { KINDS, NO_ITEM_FILTERS, type ItemFilters } from './itemFilter'

interface ItemFilterBarProps {
  filters: ItemFilters
  /** The sorts of item the kind picked has. */
  types: readonly string[]
  onChange: (filters: ItemFilters) => void
}

function Toggle({ label, checked, onChange }: { label: string; checked: boolean; onChange: (on: boolean) => void }) {
  const id = useId()
  return (
    <div className="flex min-h-(--control-min) items-center gap-2.5">
      <Checkbox id={id} checked={checked} onCheckedChange={onChange} />
      <label htmlFor={id} className="ui text-foreground">{label}</label>
    </div>
  )
}

/** The ways to narrow the list: a name or id, the kind and sort, the levels, and where the item comes from. */
export function ItemFilterBar({ filters, types, onChange }: ItemFilterBarProps) {
  const set = <K extends keyof ItemFilters>(key: K, value: ItemFilters[K]) => onChange({ ...filters, [key]: value })
  const changed = (Object.keys(NO_ITEM_FILTERS) as (keyof ItemFilters)[]).some((k) => filters[k] !== NO_ITEM_FILTERS[k])
  return (
    <form role="search" aria-label="Items" onSubmit={(e) => e.preventDefault()} className="flex flex-col gap-4">
      <div className="grid gap-x-4 gap-y-3 sm:grid-cols-2 lg:grid-cols-[minmax(0,2fr)_repeat(2,minmax(0,1fr))_repeat(2,6.5rem)]">
        <div className="sm:col-span-2 lg:col-span-1"><FormField label="Name or ID" type="search" placeholder="Search items" value={filters.query} onChange={(e) => set('query', e.target.value)} /></div>
        <Pick label="Kind" value={filters.kind} onChange={(kind) => onChange({ ...filters, kind, type: '' })} options={[['', 'All kinds'], ...KINDS.map((k): [string, string] => [k, k])]} />
        <Pick label="Sort of item" value={filters.type} onChange={(type) => set('type', type)} options={[['', 'All sorts'], ...types.map((t): [string, string] => [t, t])]} />
        <FormField label="Level from" type="number" inputMode="numeric" min={0} value={filters.minLevel} onChange={(e) => set('minLevel', e.target.value)} />
        <FormField label="Level to" type="number" inputMode="numeric" min={0} value={filters.maxLevel} onChange={(e) => set('maxLevel', e.target.value)} />
      </div>
      <div className="flex flex-wrap items-center gap-x-6 gap-y-1">
        <Toggle label="Dropped by monsters" checked={filters.dropped} onChange={(on) => set('dropped', on)} />
        <Toggle label="Sold in shops" checked={filters.sold} onChange={(on) => set('sold', on)} />
        {changed && <button type="button" onClick={() => onChange(NO_ITEM_FILTERS)} className="ui min-h-(--control-min) text-foreground underline underline-offset-2">Clear all</button>}
      </div>
    </form>
  )
}
