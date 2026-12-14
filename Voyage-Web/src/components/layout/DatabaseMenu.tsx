import { Menu } from '@base-ui/react/menu'
import { ChevronDown } from 'lucide-react'
import type { LinkItem } from '@/content/types'
import { navLinkClass } from './navLinkClass'

interface NavMenuProps {
  label: string
  items: readonly LinkItem[]
}

/** A navigation entry that opens a list of links. Base UI handles the keyboard, focus and dismissal. */
export function NavMenu({ label, items }: NavMenuProps) {
  return (
    <Menu.Root modal={false}>
      <Menu.Trigger className={`${navLinkClass} gap-1.5 font-bold`}>
        {label}
        <ChevronDown aria-hidden="true" className="size-4 flex-none" strokeWidth={2} />
      </Menu.Trigger>
      <Menu.Portal>
        <Menu.Positioner sideOffset={6} align="start" className="z-50">
          <Menu.Popup
            data-theme="dark"
            className="flex min-w-55 flex-col gap-0.5 rounded-md border border-border bg-card p-2 text-foreground outline-none"
          >
            {items.map((item) => (
              <Menu.LinkItem
                key={item.label}
                href={item.href}
                className="button flex min-h-(--control-min) items-center rounded-md px-3.5 py-2 text-foreground no-underline outline-none data-highlighted:bg-accent data-highlighted:text-accent-foreground focus-visible:outline-2 focus-visible:outline-ring"
              >
                {item.label}
              </Menu.LinkItem>
            ))}
          </Menu.Popup>
        </Menu.Positioner>
      </Menu.Portal>
    </Menu.Root>
  )
}
