import { hero } from '@/content/home'
import { site } from '@/config/site.config'
import type { ServerStatus } from '@/services/serverStatus'
import { LinkButton } from '@/components/ui/link-button'
import { PlayButton } from '@/components/primitives/PlayButton'
import { OnlineIndicator } from './OnlineIndicator'

/** What the hero says to a visitor: what the server is, and the way in. */
export function Pitch({ status }: { status: ServerStatus }) {
  return (
    <div className="flex min-w-0 flex-[1_1_440px] flex-col gap-6">
      <div className="flex flex-wrap items-center gap-x-5 gap-y-2.5">
        <OnlineIndicator status={status} />
        <span className="label text-muted-foreground uppercase">{hero.badge}</span>
      </div>
      <h1 className="display text-[clamp(2.5rem,11.5vw,3.75rem)]! text-foreground">{hero.title}</h1>
      <p className="max-w-[560px] text-[19px] leading-[1.55] text-foreground">{hero.lede}</p>
      <div className="flex flex-wrap items-center gap-3.5">
        <PlayButton size="lg" label="Play now" />
        <LinkButton href={site.links.register} variant="outline" className="px-7 py-[18.4px]">Make an ID</LinkButton>
      </div>
      <p className="caption text-muted-foreground">{hero.note}</p>
    </div>
  )
}
