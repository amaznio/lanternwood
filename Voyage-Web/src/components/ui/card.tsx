import type { ComponentProps } from 'react'
import { cn } from '@/lib/utils'

type CardProps = ComponentProps<'div'> & {
  /** `light` prints the card on paper whatever surface it sits on (a paper card on the dark page). */
  theme?: 'light'
}

/** The paper ID card: the card fill, a 16px corner and a 1px border: cards sit flat (only floating surfaces take shadow-card). */
export function Card({ className, theme, ...props }: CardProps) {
  return <div data-theme={theme} className={cn('rounded-xl border border-border bg-card text-card-foreground', className)} {...props} />
}
