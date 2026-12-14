/**
 * The Classic Cash Shop's beauty preview: pick a hair, face, dye, eye color or skin coupon and a panel under the cards
 * (UI/CashShopUI.img/BeautyPreview, drawn where its own numbers put it) shows what the coupon can give: the styles it
 * offers on your character, or your own hair or face in each color, or each skin. The Normal swatches recolor the
 * styles; Color Blend mixes two colors by a percentage.
 *
 * These are ClassicCashShopWin's own methods (classic-cashshop.js copies them on), so `this` is that window.
 */
import { CharacterLook, drawParts, lookCanvases } from '../../characters/character.js';
import { uiText } from '../kit/wzui.js';
import { allCanvases } from '../kit/win.js';

export const PANEL = { x: 457, y: 387, w: 711, h: 282 };
const COLS = 5, SLOT_W = 132, SLOT_H = 116, GAP_X = 4, GAP_Y = 2, LIST = { x: 470, y: 427 }, ROWS = 2;
const SCROLL = { x: 1151, y: 427, h: 232 };
export const BEAUTY_PER_PAGE = 6;   // the cards above the panel: two rows
/** What each coupon shows: its kind, the lists it draws from (tier) and how the panel lays out (styles / colors / mix). */
export const BEAUTY = {
  5150000: { kind: 'hair', tier: 'mystery', mode: 'styles' }, 5150100: { kind: 'hair', tier: 'signature', mode: 'styles' },
  5151000: { kind: 'hair', mode: 'colors' }, 5151100: { kind: 'hair', mode: 'colors' }, 5151200: { kind: 'hair', mode: 'colors' },
  5151201: { kind: 'hair', mode: 'mix' },
  5152000: { kind: 'face', tier: 'mystery', mode: 'styles' }, 5152200: { kind: 'face', tier: 'signature', mode: 'styles' },
  5152100: { kind: 'face', mode: 'colors' }, 5152300: { kind: 'face', mode: 'colors' }, 5152301: { kind: 'face', mode: 'mix' },
  5153000: { kind: 'skin', mode: 'skins' },
};
const OUTFIT = { 0: [1040001, 1060001], 1: [1041001, 1061001] };   // a white top and shorts, or a tube top and a red miniskirt

export class ClassicBeauty {
  /** The salons' lists from the server, by "kind:tier:gender". */
  setBeautyLists(styles) {
    this.beautyLists = new Map();
    for (const s of styles || []) {
      const k = `${s.kind ? 'face' : 'hair'}:${s.tier ? 'signature' : 'mystery'}:${s.gender}`;
      (this.beautyLists.get(k) || this.beautyLists.set(k, []).get(k)).push(s.id);
    }
  }
  /** A card clicked: a beauty coupon opens the panel; any other card closes it. */
  pickCard(c) {
    const def = BEAUTY[c.ItemId];
    if (Math.floor(c.ItemId / 1000) === 5222) { this.closeBeauty(); this.pickCrate?.(c); return; }
    if (!def) { this.closeBeauty(); return; }
    if (this.bp?.sn === c.SN) return;
    this.bp = { sn: c.SN, id: c.ItemId, ...def, color: 0, blend: def.mode === 'mix', base: 0, add: 1, mix: 50, first: 0, drop: null, drag: false };
    this.page = Math.min(this.page, Math.max(0, this.pages() - 1));
    this.btnsFor?.();
  }
  closeBeauty() { if (this.bp) { this.bp = null; this.page = 0; } }
  perPage() { return this.crateMode?.() ? 3 : this.bp ? BEAUTY_PER_PAGE : 15; }
  /** The pager's top: under the one row of crates, under the two rows with a beauty panel, or at the foot. */
  pagerY() { return this.crateMode?.() ? 277 : this.bp ? 367 : 652; }

  /** The panel's tiles: what to dress on the preview character in each. */
  beautyTiles() {
    const b = this.bp, base = this.g.look, gender = this.stats.gender ?? 0;
    const hairBase = (base?.hairId ?? 30000) - ((base?.hairId ?? 30000) % 10), hairCol = (base?.hairId ?? 0) % 10;
    const faceCol = Math.floor((base?.faceId ?? 20000) / 100) % 10, faceBase = (base?.faceId ?? 20000) - faceCol * 100;
    const tile = (o) => ({ skin: base?.skin ?? 0, hair: base?.hairId ?? 30000, face: base?.faceId ?? 20000, ...o });
    const out = [];
    if (b.mode === 'skins') for (let s = 0; s < 10; s++) out.push(tile({ skin: s }));
    else if (b.mode === 'colors') for (let c = 0; c < 8; c++) out.push(b.kind === 'hair' ? tile({ hair: hairBase + c }) : tile({ face: faceBase + c * 100 }));
    else if (b.mode === 'mix') out.push(b.kind === 'hair' ? tile({ hair: hairBase + b.base, hair2: hairBase + b.add, alpha: b.mix / 100 }) : tile({ face: faceBase + b.base * 100, face2: faceBase + b.add * 100, alpha: b.mix / 100 }));
    else {
      const ids = this.beautyLists?.get(`${b.kind}:${b.tier}:${gender}`) || [];
      for (const id of ids) {
        if (b.kind === 'hair') out.push(tile(b.blend ? { hair: id + b.base, hair2: id + b.add, alpha: b.mix / 100 } : { hair: id + (b.color || 0) }));
        else out.push(tile(b.blend ? { face: id + b.base * 100, face2: id + b.add * 100, alpha: b.mix / 100 } : { face: id + (b.color || 0) * 100 }));
      }
    }
    return out;
  }
  /** A tile's character, loaded in the background; null until it is. */
  tileLook(spec) {
    const gender = this.stats.gender ?? 0, key = `${gender}:${spec.skin}:${spec.hair}:${spec.face}`;
    this.tileCache ||= new Map();
    let t = this.tileCache.get(key);
    if (!t) {
      t = { ready: false, look: null };
      this.tileCache.set(key, t);
      const look = new CharacterLook(this.mgr.assets, { skin: spec.skin, face: spec.face, hair: spec.hair, equips: OUTFIT[gender], gender });
      look.load().then(() => this.mgr.assets.preload(lookCanvases(look, ['stand1']))).then(() => { t.look = look; t.ready = true; }).catch(() => {});
    }
    return t.ready ? t.look : null;
  }
  drawTile(ctx, spec, x, y) {
    const a = this.tileLook(spec);
    if (!a) return;
    const b = spec.hair2 !== undefined || spec.face2 !== undefined ? this.tileLook({ ...spec, hair: spec.hair2 ?? spec.hair, face: spec.face2 ?? spec.face }) : null;
    ctx.save(); ctx.beginPath(); ctx.rect(x + 4, y + 4, SLOT_W - 8, SLOT_H - 8); ctx.clip();
    ctx.imageSmoothingEnabled = false;
    const draw = (look, alpha) => {
      const parts = look.compose('stand1', 0);
      ctx.save(); ctx.globalAlpha = alpha; ctx.translate(x + SLOT_W / 2, y + SLOT_H - 12); ctx.scale(1.25, 1.25);
      drawParts(ctx, this.mgr.assets, parts, 0, 0, false);
      ctx.restore();
    };
    draw(a, 1);
    if (b) draw(b, spec.alpha);
    ctx.restore();
  }

  /** Everything the panel draws, loaded once. */
  async loadBeauty() {
    const B = this.C.BeautyPreview, H = B.colorPalette.hair, F = B.colorPalette.face;
    await this.mgr.assets.preload([B.backgrnd, B.list['canvas:slot'], B['layer:selectedPalette'], B['layer:selectedPaletteMix'], ...allCanvases(B['button:reset']),
      ...[H, F].flatMap((P) => [...allCanvases(P['tab:normalColor']), ...allCanvases(P.baseColor), ...allCanvases(P.addColor)])]);
  }
  beautyTab() { return this.bp.kind === 'face' ? this.C.BeautyPreview.colorPalette.face : this.C.BeautyPreview.colorPalette.hair; }

  drawBeauty(ctx, put) {
    const b = this.bp;
    if (!b) return;
    const B = this.C.BeautyPreview, im = (n) => this.mgr.image(n), P = this.beautyTab();
    const putO = (n) => { if (n) put(n, -(n.origin?.[0] ?? 0), -(n.origin?.[1] ?? 0)); };
    putO(B.backgrnd);
    const card = this.bySN.get(b.sn), name = card ? this.nameOf(card) : '';
    uiText(ctx, name, B['vector:couponName'][0], B['vector:couponName'][1] + 7, { color: '#000', size: 12, bold: true, base: 'middle' });
    const palette = b.mode === 'styles' || b.mode === 'mix';
    if (palette) {
      if (b.mode === 'styles') uiText(ctx, 'Normal', B['vector:normalColor'][0], B['vector:normalColor'][1] + 7, { color: '#000', size: 12, base: 'middle' });
      uiText(ctx, 'Color Blend', B['vector:colorBlend'][0], B['vector:colorBlend'][1] + 7, { color: '#000', size: 12, base: 'middle' });
      if (b.blend) putO(B['layer:selectedPaletteMix']); else if (b.mode === 'styles') putO(B['layer:selectedPalette']);
      if (b.mode === 'styles') {
        const T = P['tab:normalColor'];
        for (let i = 0; i < 8; i++) put((!b.blend && b.color === i ? T.selected : T.normal)[i], T.lt[0] + i * (15 + T.tabSpace), T.lt[1]);
      }
      this.drawBlend(ctx, put, P, b);
      putO(B['button:reset'].normal[0]);
    }
    // the tiles
    const tiles = this.beautyTiles(), rows = Math.ceil(tiles.length / COLS), slot = B.list['canvas:slot'];
    b.first = Math.max(0, Math.min(b.first, Math.max(0, rows - ROWS)));
    for (let i = 0; i < COLS * ROWS; i++) {
      const spec = tiles[b.first * COLS + i];
      if (!spec) continue;
      const x = LIST.x + (i % COLS) * (SLOT_W + GAP_X), y = LIST.y + Math.floor(i / COLS) * (SLOT_H + GAP_Y);
      put(slot, x, y);
      this.drawTile(ctx, spec, x, y);
    }
    if (!tiles.length) uiText(ctx, 'Nothing to show.', PANEL.x + PANEL.w / 2, PANEL.y + 150, { color: '#fff', size: 13, align: 'center' });
    this.scrollbar(ctx, SCROLL.x, SCROLL.y, SCROLL.h, b.first, rows, ROWS, this.mgr.B.VScr4);
    if (palette) this.drawDrop(ctx, put, P, b);
    // a slider being dragged follows the mouse
    if (b.drag) { const s = B['scroll:mixColor']; b.mix = Math.max(0, Math.min(100, Math.round(((this.mgr.mouse.x - this.x - s.lt[0]) / s.length) * 100))); }
  }
  drawBlend(ctx, put, P, b) {
    const B = this.C.BeautyPreview, s = B['scroll:mixColor'];
    // the two color pills, with their shares, and the slider between
    const pill = (group, idx, pct, x) => {
      const layer = P[group][`layer:${group}${idx}`];
      if (layer) put(layer, -(layer.origin?.[0] ?? 0), -(layer.origin?.[1] ?? 0));
      uiText(ctx, `${pct}%`, x + 16, 398 + 7, { color: '#fff', size: 11, align: 'center', base: 'middle', outline: 'rgba(0,0,0,0.5)' });
    };
    pill('baseColor', b.base, 100 - b.mix, 956); pill('addColor', b.add, b.mix, 1110);
    ctx.fillStyle = '#7d8aa8'; ctx.fillRect(s.lt[0], s.lt[1] + 6, s.length, 2);
    const kx = s.lt[0] + Math.round((s.length * b.mix) / 100);
    ctx.fillStyle = '#ffffff'; ctx.fillRect(kx - 2, s.lt[1] + 1, 5, 12); ctx.strokeStyle = '#33406a'; ctx.strokeRect(kx - 1.5, s.lt[1] + 1.5, 4, 11);
  }
  /** An open drop-down: the strip and its eight swatches (over the tiles). */
  drawDrop(ctx, put, P, b) {
    if (b.drop) {
      const g = b.drop, G = P[g], layer = G[`layer:${g}`];
      put(layer, -layer.origin[0], -layer.origin[1]);
      for (let i = 0; i < 8; i++) { const btn = G[`button:${g}${i}`], n = (g === 'baseColor' ? b.base : b.add) === i ? btn.checked[0] : btn.normal[0]; put(n, -n.origin[0], -n.origin[1]); }
    }
  }

  /** A click in the panel: whether it was on it. */
  beautyDown(lx, ly) {
    const b = this.bp;
    if (!b) return false;
    if (lx < PANEL.x || lx >= PANEL.x + PANEL.w || ly < PANEL.y || ly >= PANEL.y + PANEL.h) { b.drop = null; return false; }
    const B = this.C.BeautyPreview, P = this.beautyTab(), s = B['scroll:mixColor'];
    const tiles = this.beautyTiles(), rows = Math.ceil(tiles.length / COLS);
    const sc = this.scrollClick(lx, ly, SCROLL.x, SCROLL.y, SCROLL.h, b.first, rows, ROWS, this.mgr.B.VScr4);
    if (sc !== null) { b.first = sc; return true; }
    if (!b.drop) {   // a tile: that skin, hair or face goes on the preview character
      const col = Math.floor((lx - LIST.x) / (SLOT_W + GAP_X)), row = Math.floor((ly - LIST.y) / (SLOT_H + GAP_Y));
      if (col >= 0 && col < COLS && row >= 0 && row < ROWS && lx < LIST.x + COLS * (SLOT_W + GAP_X) - GAP_X && ly >= LIST.y) {
        const spec = tiles[b.first * COLS + row * COLS + col];
        if (spec) { this.pvBody = { skin: spec.skin, hair: spec.hair, face: spec.face }; this.redress(); return true; }
      }
    }
    const palette = b.mode === 'styles' || b.mode === 'mix';
    if (!palette) return true;
    // an open drop-down takes the click first
    if (b.drop) {
      const G = P[b.drop];
      for (let i = 0; i < 8; i++) {
        const o = G[`button:${b.drop}${i}`].normal[0].origin, x = -o[0], y = -o[1];
        if (lx >= x && lx < x + 15 && ly >= y && ly < y + 14) { b[b.drop === 'baseColor' ? 'base' : 'add'] = i; b.blend = true; break; }
      }
      b.drop = null; return true;
    }
    const T = P['tab:normalColor'];
    if (b.mode === 'styles' && ly >= T.lt[1] && ly < T.rb[1] && lx >= T.lt[0] && lx < T.rb[0]) {
      const i = Math.floor((lx - T.lt[0]) / (15 + T.tabSpace));
      if (i >= 0 && i < 8) { b.color = i; b.blend = false; }
      return true;
    }
    if (ly >= 398 && ly < 412 && lx >= 956 && lx < 989) { b.drop = 'baseColor'; b.blend = true; return true; }
    if (ly >= 398 && ly < 412 && lx >= 1110 && lx < 1143) { b.drop = 'addColor'; b.blend = true; return true; }
    if (ly >= s.lt[1] - 2 && ly < s.lt[1] + 16 && lx >= s.lt[0] - 4 && lx <= s.lt[0] + s.length + 4) { b.blend = true; b.drag = true; return true; }
    if (lx >= 665 && lx < 682 && ly >= 397 && ly < 413) { b.color = 0; b.blend = b.mode === 'mix'; b.base = 0; b.add = 1; b.mix = 50; return true; }
    return true;
  }
  beautyUp() { if (this.bp) this.bp.drag = false; }
  beautyWheel(dy) {
    const b = this.bp, x = this.mgr.mouse.x - this.x, y = this.mgr.mouse.y - this.y;
    if (!b || x < PANEL.x || y < PANEL.y) return false;
    b.first = Math.max(0, b.first + Math.sign(dy));
    return true;
  }
}
