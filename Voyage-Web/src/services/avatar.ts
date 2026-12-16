import { site } from '@/config/site.config'
import type { CharacterLookData } from './account'

/** Draws a character standing into a canvas, at this many canvas pixels to a game pixel. */
export type AvatarDrawer = (canvas: HTMLCanvasElement, look: CharacterLookData, scale: number) => Promise<void>

interface GameAvatarModule {
  drawAvatar: (canvas: HTMLCanvasElement, look: CharacterLookData, options?: { scale?: number }) => Promise<void>
}

let loaded: Promise<GameAvatarModule> | null = null

/**
 * Draws with the game's own character drawing, loaded when first wanted from where the game serves it (site.avatarUrl),
 * so the homepage carries none of it until a signed-in player has a character to show.
 */
export const drawWithGame: AvatarDrawer = async (canvas, look, scale) => {
  if (!site.avatarUrl) throw new Error('No avatar drawing is set up.')
  loaded ??= import(/* @vite-ignore */ site.avatarUrl) as Promise<GameAvatarModule>
  const { drawAvatar } = await loaded
  await drawAvatar(canvas, look, { scale })
}
