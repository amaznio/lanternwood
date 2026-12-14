import { site } from '@/config/site.config'
import { LinkButton } from '@/components/ui/link-button'
import type { ButtonVariants } from '@/components/ui/button'

interface PlayButtonProps {
  size?: ButtonVariants['size']
  label?: string
  className?: string
}

/** The one lime call to action: it takes the player to the game. */
export function PlayButton({ size = 'default', label = 'Play', className }: PlayButtonProps) {
  return <LinkButton href={site.links.play} variant="play" size={size} className={className}>{label}</LinkButton>
}
