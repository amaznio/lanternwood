import type { ReactNode } from 'react'
import { Container } from '@/components/primitives/Container'
import { Surface } from '@/components/primitives/Surface'

interface PageHeaderProps {
  /** The trail above the title: where this page is. */
  trail: { label: string; href?: string }[]
  title: string
  /** A picture beside the title (an item's icon, a monster's portrait). */
  media?: ReactNode
  /** Small labels after the line under the title ("Boss", "Cash"). */
  tags?: ReactNode
  children?: ReactNode
}

/** The dark band at the top of an inner page: its trail, its title, and a line about it. */
export function PageHeader({ trail, title, media, tags, children }: PageHeaderProps) {
  return (
    <Surface as="section" className="border-b border-border">
      <Container className="flex flex-col gap-4 py-8 md:py-10">
        <nav aria-label="Breadcrumb" className="caption flex gap-1.5 text-muted-foreground">
          {trail.map((step, i) => (
            <span key={step.label} className="flex gap-1.5">
              {i > 0 && <span aria-hidden="true">/</span>}
              {step.href ? <a href={step.href} className="text-foreground underline underline-offset-2">{step.label}</a> : <span aria-current="page" className="text-foreground">{step.label}</span>}
            </span>
          ))}
        </nav>
        <div className="flex items-center gap-5 md:gap-6">
          {media}
          <div className="flex min-w-0 flex-col gap-2">
            <h1 className="h1 text-foreground md:text-[56px]!">{title}</h1>
            {(children || tags) && (
              <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
                {children && <p className="body max-w-[44rem] text-muted-foreground">{children}</p>}
                {tags}
              </div>
            )}
          </div>
        </div>
      </Container>
    </Surface>
  )
}
