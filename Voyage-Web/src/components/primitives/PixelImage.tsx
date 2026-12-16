import { useState } from 'react'
import { cn } from '@/lib/utils'

interface PixelImageProps {
  /** The picture, or null when there is none. */
  src: string | null
  /** What it shows, for a screen reader; empty when the words beside it say so. */
  alt?: string
  /** The size of its box (a Tailwind size class). */
  className?: string
}

/** Game art in a box: kept crisp when it is made bigger, and a plain grey tile when there is none (or it will not load). */
export function PixelImage({ src, alt = '', className }: PixelImageProps) {
  const [failed, setFailed] = useState<string | null>(null)
  const missing = src === null || failed === src
  return (
    <span aria-hidden={alt === '' ? true : undefined} className={cn('inline-flex flex-none items-center justify-center overflow-hidden rounded-md bg-placeholder', className)}>
      {!missing && (
        <img src={src} alt={alt} loading="lazy" onError={() => setFailed(src)} className="max-h-full max-w-full object-contain [image-rendering:pixelated]" />
      )}
    </span>
  )
}
