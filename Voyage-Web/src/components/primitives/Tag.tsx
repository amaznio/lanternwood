import type { ComponentProps } from 'react'
import { cn } from '@/lib/utils'

/** A small label (6px corner, a 1px border): a count, a kind. `solid` is the ink, for the one that matters. */
export function Tag({ solid = false, className, ...props }: ComponentProps<'span'> & { solid?: boolean }) {
  return (
    <span
      className={cn(
        'inline-flex items-center rounded-sm border px-2 py-0.5 text-left text-[13px] leading-tight font-bold',
        solid ? 'border-primary bg-primary text-primary-foreground' : 'border-input text-foreground',
        className,
      )}
      {...props}
    />
  )
}
