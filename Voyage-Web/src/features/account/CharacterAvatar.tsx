import { useEffect, useRef } from 'react'
import { cn } from '@/lib/utils'
import type { CharacterLookData } from '@/services/account'
import { drawWithGame, type AvatarDrawer } from '@/services/avatar'

interface CharacterAvatarProps {
  look: CharacterLookData
  name: string
  draw?: AvatarDrawer
  /** Canvas pixels to a game pixel: 3 for a big portrait, 2 for a small one. */
  scale?: number
  /** How big it shows (it fills the width it is given by default). */
  className?: string
}

/** The character itself, drawn by the game's own code onto a canvas of 80 × 120 game pixels (room for a tall hat) that fills the width it is given. */
export function CharacterAvatar({ look, name, draw = drawWithGame, scale = 3, className }: CharacterAvatarProps) {
  const canvas = useRef<HTMLCanvasElement>(null)
  // the look as a string, so a new object with the same look does not draw again
  const key = JSON.stringify(look)

  useEffect(() => {
    const target = canvas.current
    if (!target) return
    let current = true
    draw(target, JSON.parse(key) as CharacterLookData, scale).catch(() => { if (current) target.getContext('2d')?.clearRect(0, 0, target.width, target.height) })
    return () => { current = false }
  }, [key, draw, scale])

  return <canvas ref={canvas} role="img" aria-label={`${name}, as they look in the game`} width={80 * scale} height={120 * scale} className={cn('block h-auto w-full [image-rendering:pixelated]', className)} />
}
