import type { Picture } from '@/content/types'
import { cn } from '@/lib/utils'

interface ImageFrameProps {
  picture: Picture
  /** CSS aspect-ratio, such as "16 / 10". */
  aspect?: string
  className?: string
}

/** A picture in the design system's frame; until there is one, the grey placeholder. Sprites stay crisp. */
export function ImageFrame({ picture, aspect = '16 / 10', className }: ImageFrameProps) {
  const frame = 'w-full rounded-md border border-placeholder-border'
  if (!picture.src) {
    return <div role="img" aria-label={picture.alt} style={{ aspectRatio: aspect }} className={cn(frame, 'bg-placeholder', className)} />
  }
  return <img src={picture.src} alt={picture.alt} style={{ aspectRatio: aspect }} className={cn(frame, 'object-cover [image-rendering:pixelated]', className)} />
}
