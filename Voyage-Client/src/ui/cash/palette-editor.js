/**
 * The Premium Palette's editor (Voyage's own): pick a Deco item you have worn once, then its hue, saturation and
 * brightness with sliders and see it on your character as you go. Confirm sends it; the server checks it all again
 * (the item, the ranges) and uses the palette up.
 */
import { el } from '../kit/dom.js';
import { CharacterLook, drawParts, lookCanvases, dropFrames } from '../../characters/character.js';
import { equippedIds } from '../../game/game.js';
import { permanent } from '../trade/itemguard.js';
import { packDye, unpackDye, isDyed } from '../../items/dye.js';
import { itemName } from '../../data/data.js';
import { CHAT_COLOR } from '../hud/statusbar.js';

const SCALE = 2, VW = 150, VH = 150;

/** The Deco items a palette can try: cash equipment, permanent, worn once (untradeable), not a ring or pet equipment. */
function targets(g) {
  const out = [];
  const ok = (it) => it && it.type === 1 && it.cash && permanent(it.expiration) && ((it.flag || 0) & 8)
    && Math.floor(it.id / 10000) !== 111 && !(Math.floor(it.id / 10000) >= 180 && Math.floor(it.id / 10000) <= 183);
  for (const [k, it] of Object.entries(g.inventory?.equipped || {})) if (Number(k) <= -100 && Number(k) !== -111 + 0 && ok(it)) out.push({ slot: Number(k), it });
  for (const [k, it] of Object.entries(g.inventory?.[6] || {})) if (ok(it)) out.push({ slot: Number(k), it });
  return out;
}

export async function openPaletteEditor(g, paletteSlot) {
  if (document.querySelector('.palette-editor')) return;
  const list = targets(g);
  if (!list.length) {
    g.hud.message('There is no Deco item to dye. A Palette works on a permanent crate-prize item that you have worn once.', CHAT_COLOR.error);
    return;
  }
  const names = await Promise.all(list.map((t) => itemName(g.assets, t.it.id).catch(() => `#${t.it.id}`)));
  let cur = 0, look = null, token = 0, closed = false;
  const hue = el('input', { type: 'range', min: 0, max: 359, value: 0 });
  const sat = el('input', { type: 'range', min: -100, max: 100, value: 0 });
  const bri = el('input', { type: 'range', min: -100, max: 100, value: 0 });
  const nums = [hue, sat, bri].map((r) => el('input', { type: 'number', min: r.min, max: r.max, value: 0, style: 'width:64px' }));
  const sync = (from, to) => { to.value = from.value; };
  [hue, sat, bri].forEach((r, i) => {
    r.addEventListener('input', () => { sync(r, nums[i]); apply(); });
    nums[i].addEventListener('input', () => {
      const v = Math.max(Number(r.min), Math.min(Number(r.max), Math.round(Number(nums[i].value) || 0)));
      r.value = v; apply();
    });
  });
  const pick = el('select', {}, ...list.map((t, i) => el('option', { value: i }, names[i] + (t.slot < 0 ? ' (worn)' : '') + (isDyed(t.it.dye) ? ' (dyed)' : ''))));
  const cv = el('canvas', { width: VW * SCALE, height: VH * SCALE, style: 'background:#9ad0f0;border-radius:6px;align-self:center' });
  const note = el('div', { style: 'font-size:12px;opacity:.8' }, 'Starts from the item’s original colors. The Palette is used up when you confirm.');
  const row = (label, r, n) => el('label', { style: 'display:flex;gap:8px;align-items:center' }, el('span', { style: 'width:88px;text-align:left' }, label), r, n);
  // quick starting points (shifts from the item's own colors, so the swatch is only a hint of the turn)
  const PRESETS = [[0, 0, 0, '#e5e3e8'], [300, 15, 10, '#df8dad'], [240, -10, 12, '#ab91df'], [160, -15, 15, '#8dcfe7'], [95, -20, 10, '#8bc8ad'], [10, 20, 10, '#f3d177'], [235, -30, -40, '#534460']];
  const setAll = (h, s, b) => { [[hue, 0, h], [sat, 1, s], [bri, 2, b]].forEach(([r, i, v]) => { r.value = v; nums[i].value = v; }); apply(); };
  const presetRow = el('div', { style: 'display:flex;gap:8px;justify-content:center' }, ...PRESETS.map(([h, s, b, col]) =>
    el('button', { title: 'Start from this', style: `width:26px;height:26px;border-radius:50%;border:2px solid #fff8;background:${col};padding:0`, onclick: () => setAll(h, s, b) })));
  const dye = () => (Number(hue.value) || Number(sat.value) || Number(bri.value) ? packDye(Number(hue.value), Number(sat.value), Number(bri.value)) : 0);

  async function build() {
    const mine = ++token, t = list[cur], s = g.stats || {};
    const eq = { ...(g.inventory?.equipped || {}) };
    if (t.slot > 0) eq[g.equipDest(t.it.id, true) ?? -101] = t.it;   // not worn yet: shown on, for the preview
    const ids = equippedIds(eq);
    const l = new CharacterLook(g.assets, { skin: s.skin, face: s.face, hair: s.hair, gender: s.gender, equips: ids });
    await l.load();
    await g.assets.preload(lookCanvases(l, ['stand1']));
    if (mine !== token || closed) { dropFrames(l); return; }
    if (look) dropFrames(look);
    look = l; apply();
  }
  function apply() { look?.setDye(list[cur].it.id, dye()); }
  function frame() {
    if (closed) return;
    const ctx = cv.getContext('2d');
    ctx.clearRect(0, 0, cv.width, cv.height);
    if (look) {
      ctx.save(); ctx.imageSmoothingEnabled = false; ctx.scale(SCALE, SCALE);
      try { drawParts(ctx, g.assets, look.compose(look.standAction(), 0), VW / 2, VH - 24, false); } catch { /* art still loading */ }
      ctx.restore();
    }
    requestAnimationFrame(frame);
  }
  pick.addEventListener('change', () => { cur = Number(pick.value); const u = isDyed(list[cur].it.dye) ? unpackDye(list[cur].it.dye) : { hue: 0, saturation: 0, brightness: 0 }; build(); });
  const close = () => { closed = true; overlay.remove(); if (look) dropFrames(look); };
  const confirm = el('button', { class: 'primary', onclick: () => {
    const d = dye();
    if (!d) { g.hud.message('Pick a color first: all three at 0 leaves the item as it is.', CHAT_COLOR.error); return; }
    const t = list[cur];
    g.cashSend(() => g.net?.paletteApply(paletteSlot, t.slot, Number(hue.value), Number(sat.value), Number(bri.value)));
    close();
  } }, 'Dye');
  const overlay = el('div', { class: 'modal-overlay palette-editor' }, el('div', { class: 'panel modal', style: 'min-width:340px' },
    el('h3', {}, 'Premium Palette'), pick, cv,
    presetRow, row('Tone', hue, nums[0]), row('Chroma', sat, nums[1]), row('Brightness', bri, nums[2]), note,
    el('div', { class: 'row' }, confirm, el('button', { onclick: close }, 'Cancel'))));
  document.body.append(overlay);
  build(); frame();
}
