import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'

export type Option = readonly [value: string, label: string]

// Base UI reads an empty string as "nothing picked", and the page uses '' for "all of them"
const enc = (v: string) => (v === '' ? '__all__' : v)
const dec = (v: string) => (v === '__all__' ? '' : v)

/** A drop-down over [value, label] pairs. */
export function Pick({ value, onChange, options, label, className, disabled }: {
  value: string; onChange: (v: string) => void; options: readonly Option[]; label: string; className?: string; disabled?: boolean
}) {
  return (
    <Select
      value={enc(value)}
      onValueChange={(v) => onChange(dec(String(v)))}
      items={options.map(([v, l]) => ({ value: enc(v), label: l }))}
      disabled={disabled}
    >
      <SelectTrigger aria-label={label} className={className}><SelectValue /></SelectTrigger>
      <SelectContent>
        {options.map(([v, l]) => <SelectItem key={v} value={enc(v)}>{l}</SelectItem>)}
      </SelectContent>
    </Select>
  )
}
