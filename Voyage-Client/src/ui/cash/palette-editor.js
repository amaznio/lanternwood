/**
 * The Premium Palette's window (Voyage's own): pick a Deco item you have worn once, then its tone, chroma and
 * brightness, and see it on your character as you go. OK sends it; the server checks it all again (the item, the
 * ranges) and uses the palette up. Drawn as a game window: the client's own frame colors, Basic.img buttons, with the three values also typed into boxes.
 */
import { Win, centred, cutText } from '../kit/win.js';
import { TextField, uiText } from '../kit/wzui.js';
import { CharacterLook, drawParts, partsBounds, lookCanvases, dropFrames } from '../../characters/character.js';
import { equippedIds } from '../../game/game.js';
import { permanent } from '../trade/itemguard.js';
import { packDye, isDyed } from '../../items/dye.js';
import { itemName } from '../../data/data.js';
import { sfx } from '../../data/audio.js';
import { CHAT_COLOR } from '../hud/statusbar.js';
import { UI_W } from '../../render/view.js';

const W = 300, H = 410;
const PREVIEW = { x: 75, y: 58, w: 150, h: 150 };
const ROWS = [
  { key: 'tone', label: 'Tone', min: 0, max: 359, y: 262 },
  { key: 'chroma', label: 'Chroma', min: -100, max: 100, y: 296 },
  { key: 'brightness', label: 'Brightness', min: -100, max: 100, y: 330 },
];
const X0 = 92, X1 = 212, FIELD = { x: 226, w: 44 };
// quick starting points: a tone / chroma / brightness shift from the item's own colors (the swatch only hints at the turn)
const PRESETS = [[0, 0, 0, '#e5e3e8'], [300, 15, 10, '#df8dad'], [240, -10, 12, '#ab91df'], [160, -15, 15, '#8dcfe7'],
  [95, -20, 10, '#8bc8ad'], [10, 20, 10, '#f3d177'], [235, -30, -40, '#534460']];
const TRACK = {
  tone: (g) => { for (let i = 0; i <= 6; i++) g.addColorStop(i / 6, `hsl(${i * 60}, 70%, 60%)`); },
  chroma: (g) => { g.addColorStop(0, '#9a9a9a'); g.addColorStop(1, '#d23a3a'); },
  brightness: (g) => { g.addColorStop(0, '#202020'); g.addColorStop(1, '#ffffff'); },
};

/** The Deco items a palette can try: cash equipment, permanent, worn once (untradeable), not a ring or pet equipment. */
function targets(g) {
  const out = [];
  const ok = (it) => it && it.type === 1 && it.cash && permanent(it.expiration) && ((it.flag || 0) & 8)
    && Math.floor(it.id / 10000) !== 111 && !(Math.floor(it.id / 10000) >= 180 && Math.floor(it.id / 10000) <= 183);
  for (const [k, it] of Object.entries(g.inventory?.equipped || {})) if (Number(k) <= -100 && ok(it)) out.push({ slot: Number(k), it });
  for (const [k, it] of Object.entries(g.inventory?.[6] || {})) if (ok(it)) out.push({ slot: Number(k), it });
  return out;
}

class PaletteWin extends Win {
  constructor(mgr, g, paletteSlot, list, names) {
    super(mgr, null, ...centred(W, H));
    this.w = W; this.h = H; this.modal = true;
    this.paletteSlot = paletteSlot; this.list = list; this.names = names;
    this.cur = 0; this.look = null; this.token = 0; this.drag = null; this.closed = false;
    this.v = { tone: 0, chroma: 0, brightness: 0 };
    this.button(mgr.B.BtOK2, 194, H - 30, () => this.ok());
    this.button(mgr.B.BtCancel2, 244, H - 30, () => mgr.close(this));
    this.closeBtn.visible = false;
    this.fields = ROWS.map((r) => {
      const f = new TextField(g.statusBar.layer, 0, 0, FIELD.w, 15, { max: 4, color: '#223' });
      f.value = '0';
      f.el.addEventListener('keydown', (e) => { e.stopPropagation(); this.key(e); });
      f.el.addEventListener('input', () => {
        const n = parseInt(f.value, 10);
        if (Number.isFinite(n)) { this.v[r.key] = Math.max(r.min, Math.min(r.max, n)); this.apply(); }
      });
      f.el.addEventListener('change', () => { f.value = String(this.v[r.key]); });
      return f;
    });
  }
  onOpen() { this.build(); }
  onClose() { this.closed = true; for (const f of this.fields) f.remove(); if (this.look) dropFrames(this.look); }

  dye() { const { tone, chroma, brightness } = this.v; return tone || chroma || brightness ? packDye(tone, chroma, brightness) : 0; }
  apply() { this.look?.setDye(this.list[this.cur].it.id, this.dye()); }
  set(tone, chroma, brightness) {
    this.v = { tone, chroma, brightness };
    ROWS.forEach((r, i) => { this.fields[i].value = String(this.v[r.key]); });
    this.apply();
  }
  async build() {
    const g = this.g, mine = ++this.token, t = this.list[this.cur], s = g.stats || {};
    const eq = { ...(g.inventory?.equipped || {}) };
    if (t.slot > 0) eq[g.equipDest(t.it.id, true) ?? -101] = t.it;   // not worn yet: shown on, for the preview
    const l = new CharacterLook(g.assets, { skin: s.skin, face: s.face, hair: s.hair, gender: s.gender, equips: equippedIds(eq) });
    await l.load();
    await g.assets.preload(lookCanvases(l, ['stand1']));
    if (mine !== this.token || this.closed) { dropFrames(l); return; }
    if (this.look) dropFrames(this.look);
    this.look = l; this.apply();
  }
  step(d) {
    this.cur = (this.cur + d + this.list.length) % this.list.length;
    this.set(0, 0, 0);
    this.look = this.look && (dropFrames(this.look), null);
    this.build();
  }
  ok() {
    const d = this.dye();
    if (!d) { this.g.hud.message('Pick a color first: all three at 0 leaves the item as it is.', CHAT_COLOR.error); return; }
    const t = this.list[this.cur], { tone, chroma, brightness } = this.v;
    this.g.cashSend(() => this.g.net?.paletteApply(this.paletteSlot, t.slot, tone, chroma, brightness));
    this.mgr.close(this);
  }
  key(e) { if (e.key === 'Escape') this.mgr.close(this); else if (e.key === 'Enter') this.ok(); }

  // ---------------------------------------------------------------- drawing
  draw(ctx) {
    super.draw(ctx);
    const k = this.g.canvas.clientWidth / UI_W;
    this.fields.forEach((f, i) => { f.rect.x = this.x + FIELD.x; f.rect.y = this.y + ROWS[i].y - 8; f.layout({ left: 0, top: 0 }, k); });
  }
  body(ctx) {
    // the frame: a dark rounded rim, the light page, a yellow title on the rim
    const rim = ctx.createLinearGradient(0, 0, 0, H);
    rim.addColorStop(0, '#6a6a6a'); rim.addColorStop(0.5, '#3c3c3c'); rim.addColorStop(1, '#555');
    ctx.fillStyle = rim; this.round(ctx, 0, 0, W, H, 7); ctx.fill();
    ctx.fillStyle = '#f7f6f1'; this.round(ctx, 5, 19, W - 10, H - 24, 4); ctx.fill();
    uiText(ctx, 'P R E M I U M   P A L E T T E', W / 2, 4, { color: '#ffe36a', size: 10, bold: true, align: 'center' });
    // the item, with arrows when there is more than one
    ctx.fillStyle = '#e4e8ef'; this.round(ctx, 14, 28, W - 28, 22, 3); ctx.fill();
    ctx.strokeStyle = '#a9b3c4'; ctx.lineWidth = 1; this.round(ctx, 14.5, 28.5, W - 29, 21, 3); ctx.stroke();
    ctx.font = '12px Arial';
    const name = this.names[this.cur] + (this.list[this.cur].slot < 0 ? ' (worn)' : '') + (isDyed(this.list[this.cur].it.dye) ? ' (dyed)' : '');
    uiText(ctx, cutText(ctx, name, W - 90), W / 2, 33, { color: '#223', size: 12, align: 'center' });
    if (this.list.length > 1) { this.arrow(ctx, 26, 39, -1); this.arrow(ctx, W - 26, 39, 1); }
    // the character
    const P = PREVIEW;
    ctx.save();
    ctx.beginPath(); ctx.rect(P.x, P.y, P.w, P.h); ctx.clip();
    ctx.fillStyle = '#a9cfee'; ctx.fillRect(P.x, P.y, P.w, P.h);
    if (this.look) {
      try {
        const parts = this.look.compose(this.look.standAction(), 0), bb = partsBounds(this.g.assets, parts);
        if (bb) {
          // as large as fits (up to 1.5x) with a margin round it, the whole figure centred in the box
          const z = Math.min(1.5, (P.w - 24) / (bb.x1 - bb.x0), (P.h - 24) / (bb.y1 - bb.y0));
          ctx.translate(P.x + P.w / 2, P.y + P.h / 2); ctx.scale(z, z); ctx.imageSmoothingEnabled = false;
          ctx.translate(-Math.round((bb.x0 + bb.x1) / 2), -Math.round((bb.y0 + bb.y1) / 2));
          drawParts(ctx, this.g.assets, parts, 0, 0, false);
        }
      } catch { /* art still loading */ }
    } else uiText(ctx, 'Loading...', P.x + P.w / 2, P.y + P.h / 2 - 6, { color: '#fff', size: 12, align: 'center' });
    ctx.restore();
    ctx.strokeStyle = '#7f9db9'; ctx.strokeRect(P.x - 0.5, P.y - 0.5, P.w + 1, P.h + 1);
    // quick presets
    PRESETS.forEach(([, , , col], i) => {
      const cx = 48 + i * 34;
      ctx.beginPath(); ctx.arc(cx, 226, 9, 0, Math.PI * 2); ctx.fillStyle = col; ctx.fill();
      ctx.lineWidth = 2; ctx.strokeStyle = '#fff'; ctx.stroke(); ctx.lineWidth = 1; ctx.strokeStyle = '#8a8a90'; ctx.beginPath(); ctx.arc(cx, 226, 10, 0, Math.PI * 2); ctx.stroke();
    });
    // the three sliders
    for (const r of ROWS) {
      uiText(ctx, r.label, 16, r.y - 6, { color: '#334', size: 12, bold: true });
      const grad = ctx.createLinearGradient(X0, 0, X1, 0); TRACK[r.key](grad);
      ctx.fillStyle = '#c9ccd4'; this.round(ctx, X0 - 1, r.y - 4, X1 - X0 + 2, 8, 4); ctx.fill();
      ctx.fillStyle = grad; this.round(ctx, X0, r.y - 3, X1 - X0, 6, 3); ctx.fill();
      const px = Math.round(X0 + ((this.v[r.key] - r.min) / (r.max - r.min)) * (X1 - X0));
      const kn = ctx.createLinearGradient(0, r.y - 7, 0, r.y + 7);
      kn.addColorStop(0, this.drag === r.key ? '#cfe0f5' : '#ffffff'); kn.addColorStop(1, this.drag === r.key ? '#7d9cc8' : '#a9b6cc');
      ctx.fillStyle = kn; this.round(ctx, px - 5, r.y - 7, 10, 14, 3); ctx.fill();
      ctx.strokeStyle = '#4d5f80'; this.round(ctx, px - 4.5, r.y - 6.5, 9, 13, 3); ctx.stroke();
      ctx.fillStyle = '#fff'; ctx.fillRect(FIELD.x, r.y - 8, FIELD.w, 15);
      ctx.strokeStyle = '#a9b3c4'; ctx.strokeRect(FIELD.x + 0.5, r.y - 7.5, FIELD.w - 1, 14);
    }
    uiText(ctx, 'Starts from the item’s original colors,', W / 2, 352, { color: '#667', size: 10, align: 'center' });
    uiText(ctx, 'and the Palette is used up when you press OK.', W / 2, 364, { color: '#667', size: 10, align: 'center' });
  }
  round(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }
  arrow(ctx, x, y, dir) {
    ctx.fillStyle = '#5a6a8a'; ctx.beginPath();
    ctx.moveTo(x + dir * 5, y - 6); ctx.lineTo(x - dir * 4, y); ctx.lineTo(x + dir * 5, y + 6); ctx.closePath(); ctx.fill();
  }

  // ---------------------------------------------------------------- mouse
  valueAt(r, lx) { return Math.round(r.min + Math.max(0, Math.min(1, (lx - X0) / (X1 - X0))) * (r.max - r.min)); }
  slideTo(r, lx) {
    this.v[r.key] = this.valueAt(r, lx);
    this.fields[ROWS.indexOf(r)].value = String(this.v[r.key]);
    this.apply();
  }
  down(lx, ly) {
    if (this.list.length > 1 && ly >= 28 && ly < 50) {
      if (lx < 48) { sfx.play('UI/BtMouseClick'); this.step(-1); return; }
      if (lx > W - 48) { sfx.play('UI/BtMouseClick'); this.step(1); return; }
    }
    PRESETS.forEach(([t, c, b], i) => {
      if (Math.hypot(lx - (48 + i * 34), ly - 226) <= 11) { sfx.play('UI/BtMouseClick'); this.set(t, c, b); }
    });
    for (const r of ROWS) {
      if (Math.abs(ly - r.y) <= 9 && lx >= X0 - 12 && lx <= X1 + 12) { sfx.play('UI/BtMouseClick'); this.drag = r.key; this.slideTo(r, lx); return; }
    }
  }
  move(lx) { if (this.drag) this.slideTo(ROWS.find((r) => r.key === this.drag), lx); }
  up() { if (this.drag) sfx.play('UI/BtMouseClick'); this.drag = null; }
}

export async function openPaletteEditor(g, paletteSlot) {
  const mgr = g.windows;
  if (mgr.order.some((w) => w instanceof PaletteWin)) return;
  const list = targets(g);
  if (!list.length) {
    g.hud.message('There is no Deco item to dye. A Palette works on a permanent crate-prize item that you have worn once.', CHAT_COLOR.error);
    return;
  }
  const names = await Promise.all(list.map((t) => itemName(g.assets, t.it.id).catch(() => `#${t.it.id}`)));
  const win = new PaletteWin(mgr, g, paletteSlot, list, names);
  await g.assets.preload(win.frames());
  mgr.show(win);
}
