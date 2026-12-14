// A character drawn once, for the site's front page (its own bundle, public/Avatar.js, loaded by the page that shows a
// player their last character): the game's own look assembly and its assets, but none of the game.
import { Assets } from './data/assets.js';
import { CharacterLook, loadZmap, lookCanvases } from './characters/character.js';

let assets = null;
let zmap = null;

/**
 * Draws a character standing, facing left, into `canvas` (feet at the middle of the bottom), `scale` canvas pixels to a
 * game pixel. `look` is { skin, face, hair, gender, equips } as the site's account API gives it; `assetsBase` is where
 * the game's assets are served.
 */
export async function drawAvatar(canvas, look, { scale = 3, assetsBase = '/play/assets' } = {}) {
  assets ??= new Assets(assetsBase);
  zmap ??= loadZmap(assets);
  await zmap;
  const avatar = new CharacterLook(assets, { skin: look.skin, face: look.face, hair: look.hair, gender: look.gender, equips: look.equips });
  await avatar.load();
  const pose = avatar.standAction();
  await assets.preload(lookCanvases(avatar, [pose]));
  const parts = avatar.compose(pose, 0);
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.imageSmoothingEnabled = false;
  ctx.save();
  ctx.translate(Math.round(canvas.width / 2), canvas.height - 6 * scale);
  ctx.scale(scale, scale);
  for (const p of parts) {
    const s = assets.slice(p.node);
    if (s) ctx.drawImage(s.img, s.x, s.y, s.w, s.h, p.x, p.y, s.w, s.h);
  }
  ctx.restore();
}
