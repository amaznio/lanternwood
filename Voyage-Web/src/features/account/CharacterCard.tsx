import { site } from '@/config/site.config'
import { LinkButton } from '@/components/ui/link-button'
import { cn } from '@/lib/utils'
import type { ReactNode } from 'react'
import type { LastCharacter } from '@/services/account'
import type { AvatarDrawer } from '@/services/avatar'
import { CharacterAvatar } from './CharacterAvatar'

/** "3 days ago": how long since a character left the game. */
export function since(ms: number, now = Date.now()): string {
  const minutes = Math.max(0, Math.round((now - ms) / 60_000))
  if (minutes < 1) return 'just now'
  if (minutes < 60) return `${minutes} minute${minutes === 1 ? '' : 's'} ago`
  const hours = Math.round(minutes / 60)
  if (hours < 24) return `${hours} hour${hours === 1 ? '' : 's'} ago`
  const days = Math.round(hours / 24)
  return `${days} day${days === 1 ? '' : 's'} ago`
}

/** What the pill on the picture says about when the character was in the game. */
function whenPlayed(character: LastCharacter): string {
  if (character.online) return 'Online now'
  return character.lastSeen ? `Last played ${since(character.lastSeen)}` : 'Not played yet'
}

/** The pill on the picture: a status dot and a word (never the colour alone). */
function StatusPill({ online, children }: { online: boolean; children: string }) {
  return (
    <span className="ui absolute top-3 left-3 z-10 inline-flex items-center gap-2 rounded-md border border-border bg-card px-3 py-1 text-card-foreground">
      <span aria-hidden="true" className={cn('size-2.5 rounded-full', online ? 'bg-success' : 'bg-muted-foreground')} />
      {children}
    </span>
  )
}

/**
 * The stage the character stands on: the backdrop (site.characterStageUrl), cut so its ground runs along the bottom
 * (the picture is 243 wide and its grass starts 125 down: 136 rows show the grass and none of the earth under it), with
 * the character's feet on the grass. Grey when the site has none. The whole stage scales with its width, so the picture
 * and the character keep their proportions at any size.
 */
function Stage({ children }: { children: ReactNode }) {
  const backdrop = site.characterStageUrl ? { backgroundImage: `url(${site.characterStageUrl})` } : undefined
  return (
    <div
      style={backdrop}
      className="relative flex aspect-[243/136] items-end justify-center overflow-hidden rounded-md border border-placeholder-border bg-placeholder bg-[length:100%_auto] bg-top bg-no-repeat pb-[2%] [image-rendering:pixelated]"
    >
      {children}
    </div>
  )
}

/**
 * The player's last character, printed on the paper card in the hero slot: the character on its stage with when it was
 * last played, then its name, level and class, and the way back into the game.
 */
export function CharacterCard({ character, draw }: { character: LastCharacter | null; draw?: AvatarDrawer }) {
  if (!character) {
    return (
      <div className="flex flex-col gap-3.5">
        <Stage>
          <p className="body-paper absolute inset-0 flex items-center justify-center px-8 text-center text-muted-foreground">Make a character in the game: pick a class and you are hunting in a minute.</p>
        </Stage>
        <div className="flex flex-col gap-3.5 px-1 pb-1">
          <h2 className="h2">No character yet</h2>
          <LinkButton href={site.links.play} variant="play" size="lg" className="w-full">Play</LinkButton>
        </div>
      </div>
    )
  }
  return (
    <div className="flex flex-col gap-3.5">
      <Stage>
        <StatusPill online={character.online}>{whenPlayed(character)}</StatusPill>
        {character.look && (
          <div className="w-1/3 flex-none">
            <CharacterAvatar look={character.look} name={character.name} draw={draw} />
          </div>
        )}
      </Stage>
      <div className="flex flex-col gap-3 px-1 pb-1">
        <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
          <h2 className="h2 break-words">{character.name}</h2>
          <p className="ui text-muted-foreground">Level {character.level} {character.job}</p>
        </div>
        <LinkButton href={site.links.play} variant="play" size="lg" className="w-full">Play</LinkButton>
      </div>
    </div>
  )
}
