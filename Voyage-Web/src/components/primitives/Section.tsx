import type { ReactNode } from 'react'
import { cn } from '@/lib/utils'
import { Container } from './Container'
import { Surface, type SurfaceProps } from './Surface'

interface SectionProps extends Pick<SurfaceProps, 'theme' | 'level'> {
  /** The anchor the navigation points to. */
  id: string
  /** The gap between the section's blocks. */
  gap?: string
  /** Vertical padding. */
  padding?: string
  className?: string
  children: ReactNode
}

/** A full-width band holding one column of content. */
export function Section({ id, theme, level, gap = 'gap-10', padding = 'py-14 md:py-22', className, children }: SectionProps) {
  return (
    <Surface as="section" id={id} theme={theme} level={level} className="scroll-mt-20">
      <Container className={cn('flex flex-col', padding, gap, className)}>{children}</Container>
    </Surface>
  )
}
