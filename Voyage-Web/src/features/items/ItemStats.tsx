import type { ItemDetail } from '@/services/items'

const row = 'flex items-baseline justify-between gap-4 border-b border-border py-2 last:border-0'

/** What the item gives when worn or used, and what it takes to wear it. */
export function ItemStats({ item }: { item: ItemDetail }) {
  const needs = item.requires
  const wants = needs
    ? ([['Level', needs.level], ['STR', needs.str], ['DEX', needs.dex], ['INT', needs.int], ['LUK', needs.luk], ['Fame', needs.fame]] as const).filter(([, n]) => n > 0)
    : []
  const facts: [string, string][] = []
  if (item.slots !== null) facts.push(['Upgrade slots', String(item.slots)])
  if (item.price !== null) facts.push(['Sells for', `${item.price.toLocaleString('en')} mesos`])
  if (needs?.jobs) facts.push(['Job', needs.jobs])
  return (
    <div className="flex flex-col gap-5">
      {item.description && <p className="body-paper whitespace-pre-line">{item.description}</p>}
      {item.stats.length > 0 && (
        <section aria-labelledby="item-stats">
          <h3 id="item-stats" className="label mb-1 text-muted-foreground uppercase">Stats</h3>
          <dl>{item.stats.map((s) => <div key={s.label} className={row}><dt>{s.label}</dt><dd className="font-bold">+{s.value}</dd></div>)}</dl>
        </section>
      )}
      {(wants.length > 0 || facts.length > 0) && (
        <section aria-labelledby="item-needs">
          <h3 id="item-needs" className="label mb-1 text-muted-foreground uppercase">Details</h3>
          <dl>
            {wants.map(([label, n]) => <div key={label} className={row}><dt>Needs {label === 'Level' ? 'level' : label}</dt><dd className="font-bold">{n}</dd></div>)}
            {facts.map(([label, value]) => <div key={label} className={row}><dt>{label}</dt><dd className="font-bold">{value}</dd></div>)}
          </dl>
        </section>
      )}
      {item.stats.length === 0 && wants.length === 0 && facts.length === 0 && !item.description && <p className="text-muted-foreground">There is nothing more to say about it.</p>}
    </div>
  )
}
