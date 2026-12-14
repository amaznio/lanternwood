import { cn } from '@/lib/utils'

interface SectionHeadingProps {
  eyebrow: string
  title: string
  className?: string
}

/** The small caption and the large title that open a section. */
export function SectionHeading({ eyebrow, title, className }: SectionHeadingProps) {
  return (
    <div className={cn('flex flex-col gap-3.5', className)}>
      <p className="label text-muted-foreground uppercase">{eyebrow}</p>
      <h2 className="h1 max-w-[720px] text-foreground">{title}</h2>
    </div>
  )
}
