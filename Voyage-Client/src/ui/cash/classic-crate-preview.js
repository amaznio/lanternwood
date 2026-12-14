/**
 * The Classic Cash Shop's Mystery Fashion Crate page: one row of crate cards (three a page) and, under it, what the
 * picked crate can hold (UI/CashShopUI.img/SpecialPreview): each prize as an icon and name on a tile, five across and
 * three down, with a scroll bar and a Rate Info button that shows each prize's chance.
 *
 * These are ClassicCashShopWin's own methods (classic-cashshop.js copies them on), so `this` is that window.
 */
import { clipText } from './cashshop/shared.js';
import { uiText } from '../kit/wzui.js';
import { allCanvases } from '../kit/win.js';
import { invType } from '../../data/data.js';

const BOX = { x: 457, y: 303 };
const COLS = 5, ROWS = 3, SLOT_W = 132, SLOT_H = 106, GAP_X = 5, GAP_Y = 3, LIST = { x: 5, y: 32 };
const SCROLL = { x: 690, y: 32, h: 328 };
export const CRATE_PER_PAGE = 3;   // one row of cards
const isCrateId = (id) => Math.floor(id / 1000) === 5222;

export class ClassicCratePanel {
  /** The crates' prizes from the server: crate id -> [{id, pct (hundredths of a percent)}]. */
  setCrateLists(crates) {
    this.crateLists = new Map();
    for (const c of crates || []) this.crateLists.set(c.id, c.items);
  }
  /** Whether this is the crate page: its cards are one row and the panel stands under them. */
  crateMode() { const s = this.subs?.()[this.sub]; return !!s && !s.search && s.name === 'Mystery Fashion Crate'; }
  pickCrate(c) {
    if (this.cp?.sn === c.SN) return;
    this.cp = { sn: c.SN, id: c.ItemId, first: 0, rates: false };
  }
  async loadCratePanel() {
    const S = this.C.SpecialPreview;
    await this.mgr.assets.preload([S.backgrnd, S.slot.back, ...allCanvases(S['button:rateInfo'])]);
  }
  crateItems() { return this.crateLists?.get(this.cp?.id) || []; }

  drawCrate(ctx, put) {
    if (!this.crateMode()) return;
    if (!this.cp) { const c = this.cellItem(0); if (c && isCrateId(c.ItemId)) this.pickCrate(c); }
    const p = this.cp;
    if (!p) return;
    const S = this.C.SpecialPreview, m = this.mgr, card = this.bySN.get(p.sn);
    put(S.backgrnd, BOX.x, BOX.y);
    uiText(ctx, card ? this.nameOf(card) : '', S['vector:itemName'][0], S['vector:itemName'][1], { color: '#000', size: 12, bold: true });
    const rb = S['button:rateInfo'].normal[0];
    put(rb, BOX.x + -rb.origin[0], BOX.y + -rb.origin[1]);
    uiText(ctx, p.rates ? 'Hide rates' : 'Rate Info', BOX.x - rb.origin[0] + 32, BOX.y - rb.origin[1] + 8, { color: '#000', size: 10, align: 'center', base: 'middle' });
    const items = this.crateItems(), rows = Math.ceil(items.length / COLS);
    p.first = Math.max(0, Math.min(p.first, Math.max(0, rows - ROWS)));
    for (let i = 0; i < COLS * ROWS; i++) {
      const it = items[p.first * COLS + i];
      if (!it) continue;
      const x = BOX.x + LIST.x + (i % COLS) * (SLOT_W + GAP_X), y = BOX.y + LIST.y + Math.floor(i / COLS) * (SLOT_H + GAP_Y);
      put(S.slot.back, x, y);
      const iim = m.image(m.icon(it.id));
      if (iim) { ctx.save(); ctx.imageSmoothingEnabled = false; ctx.drawImage(iim, Math.round(x + 66 - iim.width), y + S.slot.posIcon[1] - iim.height * 2, iim.width * 2, iim.height * 2); ctx.restore(); }
      ctx.font = '13px Arial';
      uiText(ctx, clipText(ctx, m.itemName(it.id) || '', SLOT_W - 8, 13), x + SLOT_W / 2, y + S.slot.posName[1] - (p.rates ? 6 : 0), { color: '#000', size: 13, align: 'center' });
      if (p.rates) uiText(ctx, `${(it.pct / 100).toFixed(2).replace(/\.?0+$/, '')}%`, x + SLOT_W / 2, y + S.slot.posName[1] + 9, { color: '#7a1f3d', size: 12, align: 'center', bold: true });
    }
    if (!items.length) uiText(ctx, 'Nothing to show.', BOX.x + 355, BOX.y + 170, { color: '#000', size: 13, align: 'center' });
    this.scrollbar(ctx, BOX.x + SCROLL.x, BOX.y + SCROLL.y, SCROLL.h, p.first, rows, ROWS, this.mgr.B.VScr4);
  }

  /** A click on the crate panel: whether it was on it. */
  crateDown(lx, ly) {
    const p = this.cp;
    if (!p || !this.crateMode()) return false;
    if (lx < BOX.x || lx >= BOX.x + 711 || ly < BOX.y || ly >= BOX.y + 366) return false;
    const S = this.C.SpecialPreview, rb = S['button:rateInfo'].normal[0];
    const rx = BOX.x - rb.origin[0], ry = BOX.y - rb.origin[1];
    if (lx >= rx && lx < rx + 65 && ly >= ry && ly < ry + 16) { p.rates = !p.rates; return true; }
    const items = this.crateItems(), rows = Math.ceil(items.length / COLS);
    const col = Math.floor((lx - BOX.x - LIST.x) / (SLOT_W + GAP_X)), row = Math.floor((ly - BOX.y - LIST.y) / (SLOT_H + GAP_Y));
    if (col >= 0 && col < COLS && row >= 0 && row < ROWS && lx < BOX.x + SCROLL.x) {
      const it = items[p.first * COLS + row * COLS + col];
      if (it) this.tryPrize(it.id);
      return true;
    }
    const sc = this.scrollClick(lx, ly, BOX.x + SCROLL.x, BOX.y + SCROLL.y, SCROLL.h, p.first, rows, ROWS, this.mgr.B.VScr4);
    if (sc !== null) p.first = sc;
    return true;
  }
  crateWheel(dy) {
    const p = this.cp, x = this.mgr.mouse.x - this.x, y = this.mgr.mouse.y - this.y;
    if (!p || !this.crateMode() || x < BOX.x || y < BOX.y) return false;
    p.first = Math.max(0, p.first + Math.sign(dy));
    return true;
  }
  /** A prize clicked: it goes on the preview character, or comes off again (the preview is only a try-on). */
  async tryPrize(id) {
    if (!this.worn || invType(id) !== 1) return;
    const g = this.stats.gender ?? 0, d = Math.floor(id / 1000) % 10;
    if (d < 2 && d !== g) return;   // the other gender's
    const cat = Math.floor(id / 10000);
    if (this.worn.includes(id)) {
      this.worn = this.worn.filter((x) => x !== id);
      const own = this.g.look.equipIds.find((x) => Math.floor(x / 10000) === cat);
      if (own) this.worn.push(own);
    } else {
      const clash = (x) => { const k = Math.floor(x / 10000); return k === cat || (cat === 105 && (k === 104 || k === 106)) || ((cat === 104 || cat === 106) && k === 105); };
      this.worn = [...this.worn.filter((x) => !clash(x)), id];
    }
    this.pkgPreview = true;   // not bought from here: it is no card of the shop's
    if (this.btBuyAvatar) this.btBuyAvatar.enabled = false;
    await this.redress();
  }
}
