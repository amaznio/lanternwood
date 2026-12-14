import type { InfoRow } from '@/content/types'
import { cn } from '@/lib/utils'

/** Terms and their values, a rule between each: a description list. */
export function KeyValueList({ rows }: { rows: readonly InfoRow[] }) {
  return (
    <dl>
      {rows.map(({ term, detail, mono }) => (
        <div key={term} className="flex flex-wrap justify-between gap-x-6 gap-y-1 border-b border-border py-3.5 last:border-b-0">
          <dt className="ui text-muted-foreground">{term}</dt>
          <dd className={cn('text-base text-foreground', mono ? 'font-mono font-normal' : 'font-bold')}>{detail}</dd>
        </div>
      ))}
    </dl>
  )
}
