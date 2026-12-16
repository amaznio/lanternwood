import { Menu } from 'lucide-react'
import { useState } from 'react'
import type { NavEntry } from '@/content/types'
import { Button } from '@/components/ui/button'
import { Sheet, SheetContent, SheetTitle, SheetTrigger } from '@/components/ui/sheet'
import { AccountMenu } from '@/features/account/AccountMenu'
import { navLinkClass } from './navLinkClass'

const rowClass = `${navLinkClass} w-full text-lg font-bold`

/** The header's navigation on a narrow screen: a menu button that opens the same links in a panel. */
export function MobileNav({ entries }: { entries: readonly NavEntry[] }) {
  const [open, setOpen] = useState(false)
  const close = () => setOpen(false)
  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger render={<Button variant="outline" size="icon" aria-label="Menu" />}>
        <Menu aria-hidden="true" className="size-5" />
      </SheetTrigger>
      <SheetContent aria-label="Menu">
        <SheetTitle className="pr-12">Menu</SheetTitle>
        <nav aria-label="Main" className="flex flex-col">
          {entries.map((entry) =>
            entry.kind === 'menu' ? (
              <div key={entry.label} className="flex flex-col border-y border-border py-2">
                <span className="label flex min-h-(--control-min) items-center text-muted-foreground uppercase">{entry.label}</span>
                {entry.items.map((item) => <a key={item.label} href={item.href} onClick={close} className={`${rowClass} pl-3`}>{item.label}</a>)}
              </div>
            ) : (
              <a key={entry.label} href={entry.href} onClick={close} className={rowClass}>{entry.label}</a>
            ),
          )}
        </nav>
        <div className="mt-auto"><AccountMenu stacked /></div>
      </SheetContent>
    </Sheet>
  )
}
