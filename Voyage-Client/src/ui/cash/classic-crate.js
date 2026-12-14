/**
 * The Mystery Fashion Crate (UI/UIGachapon.img): the question after buying one (UseDlg/CashShop_USE_N: "Would you like
 * to use it now?" with USE 1, USE ALL and CANCEL) and the CASHSHOP SURPRISE window (MFC) where crates are opened,
 * one at a time or up to six at once. What comes out goes into the Cash Inventory (the server's answer does that).
 */
import { Win, allCanvases } from '../kit/win.js';
import { uiText, wrapText } from '../kit/wzui.js';
import { UI_W, UI_H } from '../../render/view.js';
import { sfx } from '../../data/audio.js';

const mid = (n) => Math.round(n / 2);

/** A crate (5222000, the older Cash Shop Surprise, opens the same way). */
export const isCrate = (id) => Math.floor(id / 1000) === 5222;
/** USE ALL opens this many at most (three rows of slots). */
export const MAX_USE = 18;
const PER_ROW = 6;
const REVEAL_MS = 2400;   // MFC/rewardDelay
const CRATE_BOX = [173, 120];   // MFC/vector:box: where a lone crate or result sits
const EFFECT_AT = [210, 146];   // where the effect frames' origins land (the layer vector plus frame 0's origin)
const ROW_X = 18, SLOT_STEP = 63.5;   // the row of results, left to right

/** The badge over USE ALL: how many crates it will open. */
function badge(ctx, win, node, textAt, top, n) {
  const img = win.mgr.image(node);
  if (!img || n < 1) return;
  ctx.drawImage(img, -node.origin[0], top - node.origin[1]);
  uiText(ctx, String(n), textAt[0], top - node.origin[1] + 9, { color: '#fff', size: 11, bold: true, align: 'center', base: 'middle' });
}

/** "Successfully purchased ... Would you like to use it now?" Resolves 'one', 'all' or null. */
export class ClassicUseDialog extends Win {
  constructor(shop, box, done) {
    const U = shop.G.UseDlg.CashShop_USE_N, name = shop.mgr.itemName(box.itemId) || 'Mystery Fashion Crate';
    const lines = [...wrapText(document.createElement('canvas').getContext('2d'), `Successfully purchased ${name}.`, 200, 11), 'Would you like to use it now?'];
    const cH = Math.max(20, 15 + lines.length * 15 + 6 - 17), h = 17 + cH + 49;
    super(shop.mgr, null, mid(UI_W - 331), mid(UI_H - h));
    this.w = 331; this.h = h; this.modal = true; this.closeBtn.visible = false;
    this.U = U; this.lines = lines; this.cH = cH; this.box = box; this.done = done;
    const s = 17 + cH;
    this.button(U['button:Draw1'], 0, s, () => this.finish('one'));
    this.button(U['button:DrawAll'], 0, s, () => this.finish('all'));
    this.button(U['button:Close'], 0, s, () => this.finish(null));
  }
  frames() { return [...super.frames(), ...allCanvases(this.U.t), ...allCanvases(this.U.c), ...allCanvases(this.U.s), ...allCanvases(this.U['canvas:use_n'])]; }
  finish(v) { if (this.answered) return; this.answered = true; this.mgr.close(this); this.done(v); }
  key(e) { if (e.key === 'Escape') this.finish(null); }
  body(ctx) {
    const im = (n) => this.mgr.image(n), U = this.U, t = im(U.t), c = im(U.c), s = im(U.s);
    if (t) ctx.drawImage(t, 0, 0);
    if (c) ctx.drawImage(c, 0, 17, 331, this.cH);
    if (s) ctx.drawImage(s, 0, 17 + this.cH);
    const x = U['vector:msg'][0], last = this.lines.length - 1;
    this.lines.forEach((l, i) => {
      const y = 15 + i * 15;
      if (i < last) { uiText(ctx, l, x, y, { color: '#fff', size: 11 }); return; }
      let px = x;   // "use it" in yellow
      for (const [part, color] of [['Would you like to ', '#fff'], ['use it', '#ffe45c'], [' now?', '#fff']]) {
        uiText(ctx, part, px, y, { color, size: 11 });
        ctx.save(); ctx.font = '11px Arial, "Segoe UI", sans-serif'; px += ctx.measureText(part).width; ctx.restore();
      }
    });
  }
  draw(ctx) {
    super.draw(ctx);
    ctx.save(); ctx.translate(this.x, this.y);
    badge(ctx, this, this.U['canvas:use_n'], this.U['vector:use_n_text'], 17 + this.cH, Math.min(this.box.quantity || 1, MAX_USE));
    ctx.restore();
  }
}

/** The CASHSHOP SURPRISE window: the crate (or its results) in the arches, USE 1 / USE ALL / CANCEL. */
export class ClassicCrateWin extends Win {
  constructor(shop, box) {
    const M = shop.G.MFC;
    super(shop.mgr, M.backgrnd, mid(UI_W - 410), mid(UI_H - 287));
    this.closeBtn.visible = false; this.modal = true;
    this.M = M; this.shop = shop; this.box = box; this.run = null; this.results = [];
    this.use1 = this.button(M['button:Draw1'], 0, 0, () => this.go(1));
    this.useAll = this.button(M['button:DrawAll'], 0, 0, () => this.go(MAX_USE));
    this.cancel = this.button(M['button:Close'], 0, 0, () => this.mgr.close(this));
  }
  frames() {
    const M = this.M;
    return [...super.frames(), ...allCanvases(M.EffectNormal), ...allCanvases(M['canvas:common']), ...allCanvases(M['canvas:use_n'])];
  }
  onClose() { if (this.shop.gachapon === this) this.shop.gachapon = null; }
  key(e) { if (e.key === 'Escape' && !this.run) this.mgr.close(this); }
  /** Open up to n crates, one request after another (each answer asks for the next). */
  go(n) {
    if (this.run || this.box.quantity <= 0) return;
    this.results = [];
    this.run = { want: Math.min(n, this.box.quantity, MAX_USE), got: [], done: false };
    this.ask();
  }
  ask() { this.shop.g.net?.cashShopSurprise(this.box.cashId); }
  /** An answer from the server: what came out of one crate. */
  won(itemId, count, jackpot) {
    const r = this.run;
    if (!r || r.done) return;
    r.got.push({ itemId, count, jackpot });
    if (r.got.length < r.want && this.box.quantity > 0) this.ask(); else this.finishRun();
  }
  /** The server refused one (the locker is full, or the box is gone): show what came out so far. */
  failed() {
    if (this.run?.got.length) this.finishRun(); else this.run = null;
  }
  finishRun() {
    const r = this.run;
    r.done = true; r.at = performance.now(); r.reveal = r.at + REVEAL_MS;
    sfx.play('UI/CashGachaponNormal');
  }
  slot(i, n) {
    if (n === 1) return CRATE_BOX;
    const rows = Math.ceil(n / PER_ROW), row = Math.floor(i / PER_ROW), top = rows === 1 ? CRATE_BOX[1] : 70 + (3 - rows) * 15;
    return [Math.round(ROW_X + (i % PER_ROW) * SLOT_STEP), top + row * 62];
  }
  body(ctx) {
    const m = this.mgr, M = this.M, now = performance.now(), r = this.run;
    if (r?.done && now >= r.reveal) { this.results = r.got; this.run = null; }
    const idle = !this.run, left = this.box.quantity > 0;
    this.use1.enabled = this.useAll.enabled = idle && left;
    this.cancel.enabled = idle;
    // the light: a loop of 8 frames while it waits, the burst (8..27) while the crate opens
    const burst = this.run?.done;
    const frame = burst ? Math.min(27, 8 + Math.floor((now - this.run.at) / (REVEAL_MS / 20))) : Math.floor(now / 110) % 8;
    const fx = M.EffectNormal?.[frame], fi = fx && m.image(fx);
    if (fi) ctx.drawImage(fi, EFFECT_AT[0] - (fx.origin?.[0] || 0), EFFECT_AT[1] - (fx.origin?.[1] || 0));
    const frameImg = m.image(M['canvas:common']);
    const put = (itemId, i, n) => {
      const [x, y] = this.slot(i, n);
      if (frameImg) ctx.drawImage(frameImg, x, y);
      m.drawIcon(ctx, m.icon(itemId), x + 10, y + 10, itemId);
    };
    if (this.run || !this.results.length) put(this.box.itemId, 0, 1);   // the crate, until it has opened
    else this.results.forEach((it, i) => put(it.itemId, i, this.results.length));
  }
  draw(ctx) {
    super.draw(ctx);
    const left = Math.min(this.box.quantity, MAX_USE);
    ctx.save(); ctx.translate(this.x, this.y);
    badge(ctx, this, this.M['canvas:use_n'], this.M['vector:use_n_text'], 0, left);
    ctx.restore();
  }
}
