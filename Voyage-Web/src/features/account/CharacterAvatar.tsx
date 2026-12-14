import { useEffect, useRef } from 'react'
import type { CharacterLookData } from '@/services/account'
import { drawWithGame, type AvatarDrawer } from '@/services/avatar'

interface CharacterAvatarProps {
  look: CharacterLookData
  name: string
  draw?: AvatarDrawer
}

/** The character itself, drawn by the game's own code onto a canvas of 240 × 360 (three canvas pixels to a game pixel, room for a tall hat) that fills the width it is given. */
export function CharacterAvatar({ look, name, draw = drawWithGame }: CharacterAvatarProps) {
  const canvas = useRef<HTMLCanvasElement>(null)
  // the look as a string, so a new object with the same look does not draw again
  const key = JSON.stringify(look)

  useEffect(() => {
    const target = canvas.current
    if (!target) return
    let current = true
    draw(target, JSON.parse(key) as CharacterLookData).catch(() => { if (current) target.getContext('2d')?.clearRect(0, 0, target.width, target.height) })
    return () => { current = false }
  }, [key, draw])

  return <canvas ref={canvas} role="img" aria-label={`${name}, as they look in the game`} width={240} height={360} className="block h-auto w-full [image-rendering:pixelated]" />
}
