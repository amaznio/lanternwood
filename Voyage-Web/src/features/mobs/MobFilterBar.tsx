import { useId } from 'react'
import { Checkbox } from '@/components/ui/checkbox'
import { FormField } from '@/components/primitives/FormField'
import { NO_FILTERS, type MobFilters } from './mobFilter'

interface MobFilterBarProps {
  filters: MobFilters
  onChange: (filters: MobFilters) => void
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

/** The ways to narrow the list: a name, the levels, bosses, and whether to hide the monsters no map has. */
export function MobFilterBar({ filters, onChange }: MobFilterBarProps) {
  const set = <K extends keyof MobFilters>(key: K, value: MobFilters[K]) => onChange({ ...filters, [key]: value })
  const changed = (Object.keys(NO_FILTERS) as (keyof MobFilters)[]).some((k) => filters[k] !== NO_FILTERS[k])
  return (
    <form role="search" aria-label="Monsters" onSubmit={(e) => e.preventDefault()} className="flex flex-wrap items-end gap-x-4 gap-y-3">
      <div className="min-w-60 flex-[2_1_16rem]"><FormField label="Name" type="search" placeholder="Search monsters by name" value={filters.query} onChange={(e) => set('query', e.target.value)} /></div>
      <div className="w-28"><FormField label="Level from" type="number" inputMode="numeric" min={1} value={filters.minLevel} onChange={(e) => set('minLevel', e.target.value)} /></div>
      <div className="w-28"><FormField label="Level to" type="number" inputMode="numeric" min={1} value={filters.maxLevel} onChange={(e) => set('maxLevel', e.target.value)} /></div>
      <Toggle label="Bosses only" checked={filters.bossesOnly} onChange={(on) => set('bossesOnly', on)} />
      <Toggle label="Only monsters on a map" checked={filters.onMapsOnly} onChange={(on) => set('onMapsOnly', on)} />
      {changed && <button type="button" onClick={() => onChange(NO_FILTERS)} className="ui min-h-(--control-min) text-foreground underline underline-offset-2">Clear all</button>}
    </form>
  )
}
