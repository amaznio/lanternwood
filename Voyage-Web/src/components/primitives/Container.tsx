import type { ComponentProps } from 'react'
import { cn } from '@/lib/utils'

/** The page's column: centred at the marketing width, with a gutter that grows with the screen. */
export function Container({ className, ...props }: ComponentProps<'div'>) {
  return <div className={cn('mx-auto w-full max-w-(--content-max-wide) px-[clamp(var(--space-4),4vw,var(--space-12))]', className)} {...props} />
}
