import type { NavEntry } from '@/content/types'
import { NavMenu } from './DatabaseMenu'
import { navLinkClass } from './navLinkClass'

/** The header's navigation: each entry is a link or a menu, as the content says. */
export function MainNav({ entries }: { entries: readonly NavEntry[] }) {
  return (
    <nav aria-label="Main" className="flex flex-wrap items-center gap-x-7 gap-y-1">
      {entries.map((entry) =>
        entry.kind === 'menu' ? (
          <NavMenu key={entry.label} label={entry.label} items={entry.items} />
        ) : (
          <a key={entry.label} href={entry.href} className={`${navLinkClass} font-bold`}>{entry.label}</a>
        ),
      )}
    </nav>
  )
}
