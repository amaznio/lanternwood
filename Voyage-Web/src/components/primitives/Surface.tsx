import type { HTMLAttributes } from 'react'
import { cn } from '@/lib/utils'

export interface SurfaceProps extends HTMLAttributes<HTMLElement> {
  /** The element to render. */
  as?: 'div' | 'section' | 'header' | 'footer'
  /** `dark` is the graphite cloth, `light` is paper. Everything inside takes its colours from it. */
  theme?: 'dark' | 'light'
  /** `base` is the page colour; `raised` is the card colour (a deeper graphite on the cloth). */
  level?: 'base' | 'raised'
}

/** A band of the page: one theme and one fill, so the components inside need to know neither. */
export function Surface({ as: Element = 'div', theme = 'dark', level = 'base', className, ...props }: SurfaceProps) {
  const fill = level === 'raised' ? 'bg-card' : 'bg-background'
  return <Element data-theme={theme} className={cn(fill, 'text-foreground', className)} {...props} />
}
