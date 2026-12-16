/**
 * Palette dyes (a Voyage matter, after Classic's Mystery / Premium Palette): a cash equip can carry a shift of hue,
 * saturation and brightness, kept as one int (the server's client.inventory.Dye packs it the same way):
 *   bits 0-8 hue (0-359 degrees), 9-16 saturation + 100, 17-24 brightness + 100, bit 26 set on every dye.
 * 0 is no dye. A dyed piece is drawn from a recoloured copy of its image, made once per image and dye.
 */
const MARK = 1 << 26;

/** The packed dye for these values, each brought into its range (hue wraps; saturation and brightness are -100..100). */
export function packDye(hue, sat, bri) {
  const h = (((Math.round(hue) % 360) + 360) % 360);
  const s = Math.max(-100, Math.min(100, Math.round(sat))) + 100, b = Math.max(-100, Math.min(100, Math.round(bri))) + 100;
  return MARK | h | (s << 9) | (b << 17);
}
export const isDyed = (dye) => !!dye && (dye & MARK) !== 0;
/** { hue, sat, bri } of a packed dye (all 0 for none). */
export function unpackDye(dye) {
  if (!isDyed(dye)) return { hue: 0, sat: 0, bri: 0 };
  return { hue: dye & 0x1FF, sat: ((dye >> 9) & 0xFF) - 100, bri: ((dye >> 17) & 0xFF) - 100 };
}

/**
 * Shifts one RGB colour (0-255 each, written into out[0..2]): the hue turned; then saturation toward / away from the
 * colour's own grey (so -100 is a grey with the same lightness, +100 twice as vivid); then brightness, which darkens
 * (-100: a fifth of the light left) or lightens (+100: four fifths of the way to white), the shading kept between.
 */
function shift(r, g, b, hue, sMul, bri, out) {
  const max = Math.max(r, g, b), min = Math.min(r, g, b), d = max - min;
  if (hue && d) {
    let h = 0;
    if (max === r) h = ((g - b) / d) % 6; else if (max === g) h = (b - r) / d + 2; else h = (r - g) / d + 4;
    h = (h * 60 + 360 + hue) % 360;
    const s = d / max, v = max / 255, c = v * s, x = c * (1 - Math.abs(((h / 60) % 2) - 1)), m = v - c;
    const k = Math.floor(h / 60);
    const rgb = [[c, x, 0], [x, c, 0], [0, c, x], [0, x, c], [x, 0, c], [c, 0, x]][k % 6];
    r = (rgb[0] + m) * 255; g = (rgb[1] + m) * 255; b = (rgb[2] + m) * 255;
  }
  if (sMul !== 1) {
    const grey = 0.299 * r + 0.587 * g + 0.114 * b;
    r = grey + (r - grey) * sMul; g = grey + (g - grey) * sMul; b = grey + (b - grey) * sMul;
  }
  const k = bri * 0.8;   // (never all the way to black or white: the item keeps its shading at either end)
  const lift = (c) => Math.max(0, Math.min(255, k < 0 ? c * (1 + k) : c + (255 - c) * k));
  out[0] = Math.round(lift(r)); out[1] = Math.round(lift(g)); out[2] = Math.round(lift(b));
}

/** A canvas holding the w x h part of img at (sx, sy), recoloured by the dye (null when the browser won't give its pixels). */
export function recolor(img, sx, sy, sw, sh, dye) {
  const { hue, sat, bri } = unpackDye(dye);
  const c = document.createElement('canvas');
  c.width = sw; c.height = sh;
  const ctx = c.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(img, sx, sy, sw, sh, 0, 0, sw, sh);
  let data;
  try { data = ctx.getImageData(0, 0, sw, sh); } catch { return null; }   // (an image from another origin)
  const px = data.data, sMul = 1 + sat / 100, bMul = bri / 100, out = [0, 0, 0];
  for (let i = 0; i < px.length; i += 4) {
    if (!px[i + 3]) continue;
    shift(px[i], px[i + 1], px[i + 2], hue, sMul, bMul, out);
    px[i] = out[0]; px[i + 1] = out[1]; px[i + 2] = out[2];
  }
  ctx.putImageData(data, 0, 0);
  return c;
}

const MAX_KEPT = 3000;   // recoloured pieces kept; past that the lot starts over
const kept = new Map();   // dye -> WeakMap(image -> Map("x,y,w,h" -> slice))
let keptCount = 0;

/**
 * What assets.slice gives ({ img, x, y, w, h }), recoloured by the dye: its own image, kept for the next time. Without
 * a dye, or if it can't be recoloured, the slice itself. Unlike assets.slice's, the object is not reused.
 */
export function dyedSlice(s, dye) {
  if (!s || !isDyed(dye)) return s;
  let byImg = kept.get(dye);
  if (!byImg) kept.set(dye, byImg = new WeakMap());
  let cuts = byImg.get(s.img);
  if (!cuts) byImg.set(s.img, cuts = new Map());
  const key = `${s.x},${s.y},${s.w},${s.h}`;
  let r = cuts.get(key);
  if (r === undefined) {
    if (keptCount >= MAX_KEPT) { kept.clear(); keptCount = 0; return dyedSlice(s, dye); }
    const c = recolor(s.img, s.x, s.y, s.w, s.h, dye);
    r = c ? { img: c, x: 0, y: 0, w: s.w, h: s.h } : null;
    cuts.set(key, r); keptCount++;
  }
  return r || s;
}
