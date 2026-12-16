import type { NavEntry } from '@/content/types'
import { cn } from '@/lib/utils'
import { NavMenu } from './DatabaseMenu'
import { navLinkClass } from './navLinkClass'

/** The header's navigation: each entry is a link or a menu, as the content says. */
export function MainNav({ entries, className }: { entries: readonly NavEntry[]; className?: string }) {
  return (
    <nav aria-label="Main" className={cn('flex items-center gap-x-5 whitespace-nowrap 2xl:gap-x-7', className)}>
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
