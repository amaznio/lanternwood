import { useId } from 'react'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'

export type Option = readonly [value: string, label: string]

// Base UI reads an empty string as "nothing picked", and the filters use '' for "all of them"
const enc = (v: string) => (v === '' ? '__all__' : v)
const dec = (v: string) => (v === '__all__' ? '' : v)

interface PickProps {
  label: string
  value: string
  onChange: (value: string) => void
  options: readonly Option[]
  disabled?: boolean
}

/** A label above a drop-down over [value, label] pairs (the list opens in the light theme: the database pages are light). */
export function Pick({ label, value, onChange, options, disabled }: PickProps) {
  const id = useId()
  return (
    <div className="flex flex-col gap-1.5">
      <label id={id} className="ui text-foreground">{label}</label>
      <Select value={enc(value)} onValueChange={(v) => onChange(dec(String(v)))} items={options.map(([v, l]) => ({ value: enc(v), label: l }))} disabled={disabled}>
        <SelectTrigger aria-labelledby={id} className="w-full"><SelectValue /></SelectTrigger>
        <SelectContent data-theme="light" alignItemWithTrigger={false}>
          {options.map(([v, l]) => <SelectItem key={v} value={enc(v)}>{l}</SelectItem>)}
        </SelectContent>
      </Select>
    </div>
  )
}
