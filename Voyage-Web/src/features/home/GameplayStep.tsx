import type { GameplayEntry } from '@/content/types'
import { cn } from '@/lib/utils'
import { ImageFrame } from '@/components/primitives/ImageFrame'

interface GameplayStepProps extends GameplayEntry {
  /** 1-based position, shown as "01". */
  number: number
  /** Puts the picture on the right. */
  reversed?: boolean
}

/** One part of the game: a picture beside its title, a line about it and a few highlights. */
export function GameplayStep({ number, reversed = false, title, description, highlights, picture }: GameplayStepProps) {
  return (
    <article className={cn('flex flex-wrap items-center gap-x-16 gap-y-10', reversed ? 'flex-row-reverse' : 'flex-row')}>
      <div className="min-w-0 flex-[1_1_480px]">
        <ImageFrame picture={picture} />
      </div>
      <div className="flex min-w-0 flex-[1_1_360px] flex-col gap-4.5">
        <p className="font-mono text-[15px] text-muted-foreground">{String(number).padStart(2, '0')}</p>
        <h3 className="text-[34px] leading-[1.1] font-extrabold text-foreground">{title}</h3>
        <p className="body max-w-[480px] leading-[1.55] text-foreground">{description}</p>
        <ul className="m-0 flex flex-col gap-2.5 p-0">
          {highlights.map((highlight) => (
            <li key={highlight} className="ui flex list-none gap-3 font-normal text-foreground">
              <span aria-hidden="true" className="mt-2 size-2 flex-none rounded-full bg-play" />
              {highlight}
            </li>
          ))}
        </ul>
      </div>
    </article>
  )
}
