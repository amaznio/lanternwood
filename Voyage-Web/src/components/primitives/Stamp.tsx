import type { ReactNode } from 'react'
import { cn } from '@/lib/utils'

/** The blue rubber stamp: round, dashed, turned a little. Decorative; it repeats what the page already says. */
export function Stamp({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div
      aria-hidden="true"
      data-theme="light"
      className={cn('flex size-26 rotate-[8deg] items-center justify-center rounded-full border-2 border-dashed border-stamp bg-card p-3.5 text-center text-xs leading-[1.3] font-bold tracking-[0.12em] text-stamp uppercase', className)}
    >
      {children}
    </div>
  )
}
