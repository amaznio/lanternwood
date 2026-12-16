/**
 * MapleStory Classic World's Cash Shop (UI/CashShopUI.img): a 1366x768 screen of its own. The preview, the cash locker
 * and the item list (seven categories with their sub-categories, 15 items a page) are laid out from that file's own
 * numbers; what happens behind them - buying, the locker, the preview's dressing, the server's answers - is the
 * ordinary Cash Shop window's (cashshop.js), which this window extends.
 *
 * Classic's Etc/CashShopCategory.img only lists the Main category's items; the other categories are told by item.
 */
import { CashShopWin } from './cashshop.js';
import { allCanvases } from '../kit/win.js';
import { uiText, editBox, placeBox } from '../kit/wzui.js';
import { ClassicGiftDialog, ClassicGiftNoteDialog, ClassicDetailDialog, ClassicPackageDialog } from './classic-dialogs.js';
import { ClassicUseDialog, ClassicCrateWin, isCrate, MAX_USE } from './classic-crate.js';
import { fmt } from '../../data/data.js';
import { sfx } from '../../data/audio.js';
import { drawParts } from '../../characters/character.js';
import { UI_W, UI_H } from '../../render/view.js';
import { clipText, isMesoSN } from './cashshop/shared.js';
import { ClassicBeauty } from './classic-beauty.js';
import { ClassicCratePanel } from './classic-crate-preview.js';
import { ClassicPreviewPanel, ZOOMS } from './classic-preview.js';

const PER_PAGE = 15, COLS = 3, CARD_W = 238, CARD_H = 91;
const INVEN = { x: 183, y: 640, cols: 6, rows: 3, w: 37.5, h: 37, bar: [411, 639, 112] };
const LOCKER = { x: 183, y: 460, cols: 6, rows: 2, w: 37.5, h: 36.5, bar: [412, 461, 72] };
const num = (k) => /^\d+$/.test(k);

/** Which category and sub-category (by the names in Etc/CashShopCategory.img) a commodity is listed under. */
function classify(itemId) {
  if (itemId === 5680100 || itemId === 5782003) return ['Beauty', 'Misc'];   // the Gender Change Coupon and the Premium Palette (ours)
  const k = Math.floor(itemId / 10000), k3 = Math.floor(itemId / 1000);
  if (k === 910) return ['Seasonal', 'Packages'];
  if (itemId === 5222000 || k === 522) return ['Special', 'Mystery Fashion Crate'];
  if (k === 100) return ['Fashion', 'Hats'];
  if (k === 105) return ['Fashion', 'Outfits'];
  if (k === 104) return ['Fashion', 'Tops'];
  if (k === 106) return ['Fashion', 'Bottoms'];
  if (k === 107) return ['Fashion', 'Shoes'];
  if (k3 === 5150 || k3 === 5151) return ['Beauty', 'Hairstyles'];
  if (k3 === 5152) return ['Beauty', 'Faces'];
  if (k === 515 || k === 516 || k === 517) return ['Beauty', 'Misc'];
  if (k === 500) return ['Pets', 'Pets'];
  if (k >= 180 && k <= 183) return ['Pets', 'Pet Equip'];
  if (k === 518 || k === 519 || k === 524) return ['Pets', 'Pet Care'];
  if (k === 512 || k === 501) return ['Utility', 'Atmospheric Effect'];
  if (k === 507 || k === 508 || k === 510 || k === 520) return ['Utility', 'Social'];
  if (k < 200) return ['Fashion', 'Outfits'];   // other equipment
  return ['Utility', 'Convenience'];
}

export class ClassicCashShopWin extends CashShopWin {
  constructor(mgr, d) {
    super(mgr, d);   // (which starts init() below)
    this.x = 0; this.y = 0; this.w = UI_W; this.h = UI_H;
    this.closeBtn.visible = false;
    this.cats = []; this.tab = 0; this.sub = 0; this.page = 0; this.csel = null; this.cfirst = 0;
    this.groups = new Map(); this.subNames = new Map(); this.itemTabs = [];
    this.cart = new Set(); this.query = ''; this.itab2 = 0; this.ifirst2 = 0; this.isel2 = null;
  }
  onClose() { super.onClose(); this.searchBox?.remove(); this.chatBox?.remove(); }
  keyDown() {}

  async init() {
    const a = this.mgr.assets;
    const [C, com, cats, special, slotItems, pkg] = await Promise.all([a.json('UI/CashShopUI.img'), a.json('Etc/Commodity.img'), a.json('Etc/CashShopCategory.img'),
      a.json('Item/Special/0910.img'), a.json('Item/Special/0911.img'), a.json('Etc/CashPackage.img')]);
    this.G = await a.json('UI/UIGachapon.img');   // the crate boxes
    this.C = C; this.pkg = pkg || {}; this.special = special || {}; this.slotItems = slotItems || {};
    this.buildCatalog(com || {}, cats || {});
    const X = C.context, P = C.preview, S = C.saleEntry, L = C.cashLocker;
    this.bg = C.backgrnd;
    await a.preload([C.backgrnd, X.backgrnd, ...allCanvases(X.categoryBar), ...allCanvases(X['tab:category'].selected), ...allCanvases(X['tab:category'].normal),
      P.backgrnd, P['layer:preview_back0'], L.backgrnd, L['canvas:itemSlot'], S.backgrnd, S.empty, S.discountRateBack, ...allCanvases(S.tag), ...allCanvases(S.btBuy), ...allCanvases(S.btDetail),
      C.itemInven.backgrnd, C.itemInven['canvas:itemSlot'], ...allCanvases(C.itemInven['tab:inven']), C.context['layer:searchBackgrnd'], C.context['canvas:cartCheckOut'], C.context['layer:noResultsFound'],
      ...allCanvases(S.chkBuy), ...allCanvases(S.chkToCart), C.packageDetail.backgrnd_t, C.packageDetail.backgrnd_c, C.packageDetail.backgrnd_b, C.packageDetail.entity.backgrnd, ...allCanvases(C.packageDetail['button:close']), ...allCanvases(C.sendGift.backgrnd), ...allCanvases(C.sendGift['button:confirm']), ...allCanvases(C.sendGift['button:cancel']), ...allCanvases(C.receiveGift.backgrnd), ...allCanvases(C.receiveGift['button:accept']), ...allCanvases(C.receiveGift['button:cancel']),
      ...allCanvases(this.mgr.B.VScr4), ...allCanvases(this.mgr.B.BtOK2), ...allCanvases(this.mgr.B.BtCancel2), ...allCanvases(this.mgr.B.Notice3 || this.mgr.B.YesNo3 || {})]);
    // the buttons sit where their art's own origin puts them (a Classic button's origin is minus its place)
    const at = (node, fn) => this.button(node, 0, 0, fn);
    at(X['button:chargeCash'], () => this.alert('Please visit the website to charge your account.'));
    at(X['button:checkCash'], () => this.checkCash());
    at(X['button:coupon'], () => this.enterCoupon());
    at(X['button:exit'], () => this.g.leaveCashShop());
    this.btBuyAvatar = at(P['button:buyall'], () => this.buyWorn());
    at(P['button:default'], () => this.dress(null));
    at(P['button:takeoff'], () => this.dress([]));
    this.setupPreview();
    await a.preload(this.previewArt());
    at(C.itemInven['button:moveToLocker'], () => this.isel2 && this.putIn({ cashId: this.isel2.cashId, id: this.isel2.id }));
    this.btCartBuy = at(X['button:cartBuy'], () => this.buyCart());
    this.btCartDel = at(X['button:cartDelete'], () => { this.cart.clear(); });
    this.btCartBuy.visible = this.btCartDel.visible = false;   // the cart and the wish list are switched off
    this.searchBox = editBox(this, 85, 17, 20);
    this.searchBox.el.addEventListener('keydown', (e) => { e.stopPropagation(); if (e.key === 'Enter') this.doSearch(); });
    this.cells = [];
    for (let i = 0; i < PER_PAGE; i++) {
      this.cells.push({ buy: this.button(S.btBuy, 0, 0, () => this.buy(this.cellItem(i))), detail: this.button(S.btDetail, 0, 0, () => this.showPackage(this.cellItem(i))) });
    }
    await a.preload(this.buttons.flatMap((b) => b.frames()));
    this.setBeautyLists(this.serverData.styles);
    await this.loadBeauty();
    await this.loadCratePanel();
    this.setCrateLists(this.serverData.crates);
    this.dress(null);
    this.ready = true;
    this.checkCash();   // the NX amounts (the server only sends them when asked)
    if (this.g.csPreselect) this.g.csPreselect = 0;
  }

  // ---------------------------------------------------------------- catalogue
  buildCatalog(com, cats) {
    const d = this.serverData, removed = new Set(d.removed || []);
    const bySN = new Map();
    for (const c of Object.values(com)) if (c?.SN && !removed.has(c.SN)) bySN.set(c.SN, { ...c });
    for (const m of d.mods || []) bySN.set(m.SN, { ...(bySN.get(m.SN) || {}), ...m, priceSet: m.Price !== undefined });
    for (const c of bySN.values()) c.Period = 0;   // nothing here runs out: no "7 days" on the cards, none on the items
    this.bySN = bySN;
    setTimeout(() => this.maybeWishGift(), 0);
    this.cats = Object.keys(cats).filter(num).sort((x, y) => x - y).map((k) => {
      const c = cats[k];
      const subs = Object.keys(c).filter(num).sort((x, y) => x - y).map((s) => ({ name: c[s].name, list: [], sns: c[s].commoditySN ? Object.values(c[s].commoditySN) : null }));
      return { name: c.name, subs };
    });
    const find = (cat, sub) => this.cats.find((c) => c.name === cat)?.subs.find((s) => s.name === sub);
    for (const cat of this.cats) for (const sub of cat.subs) if (sub.sns) for (const sn of sub.sns) { const c = bySN.get(sn); if (c?.OnSale === 1 && c.ItemId) sub.list.push(c); }
    const inMain = new Set(this.cats[0]?.subs[0]?.list.map((c) => c.SN));
    for (const c of bySN.values()) {
      if (c.OnSale !== 1 || !c.ItemId || isMesoSN(c.SN)) continue;
      const [cat, sub] = classify(c.ItemId), s = find(cat, sub);
      if (s && !s.sns) s.list.push(c);
    }
    for (const cat of this.cats) for (const sub of cat.subs) if (!sub.sns) sub.list.sort((x, y) => (y.Priority || 0) - (x.Priority || 0) || x.ItemId - y.ItemId);
    this.mainSNs = inMain;
  }
  /** The sub-categories: the file's, and on the first category the wish list; after a search, its results. */
  subs() {
    const base = this.cats[this.tab]?.subs || [];
    return [...base, ...(this.query ? [{ name: 'Search', search: true }] : [])];
  }
  list() {
    const s = this.subs()[this.sub];
    if (s?.search) return this.found || [];
    return s?.list || [];
  }
  doSearch() {
    const q = this.searchBox.value.trim().toLowerCase();
    this.query = q; this.found = [];
    if (!q) { if (this.subs()[this.sub]?.search || this.sub >= this.subs().length) this.sub = 0; return; }
    const seen = new Set();
    for (const cat of this.cats) for (const sub of cat.subs) for (const c of sub.list) {
      if (!seen.has(c.SN) && this.nameOf(c).toLowerCase().includes(q)) { seen.add(c.SN); this.found.push(c); }
    }
    this.sub = this.subs().length - 1; this.page = 0;
  }
  /** Tab i's left edge: the categories a little apart from the bar's left, the Cart tab flush with its right end. */
  tabX(i) { const T = this.C.context['tab:category']; return T.lt[0] + 8 + i * 86; }
  pages() { return Math.ceil(this.list().length / this.perPage()); }
  cellItem(i) { return i >= this.perPage() ? null : this.list()[this.page * this.perPage() + i] || null; }
  cellAt(i) { return { x: 458 + CARD_W * (i % COLS), y: 181 + CARD_H * Math.floor(i / COLS) }; }
  setTab(t, sub = 0) {
    if (!this.cats[t] || (t === this.tab && sub === this.sub)) return;
    if (t !== this.tab) sfx.play('UI/Tab');
    this.tab = t; this.sub = sub; this.page = 0; this.bp = null; this.cp = null;
  }
  setPage(p) { const n = this.pages(); if (n) this.page = ((p % n) + n) % n; }

  // ---------------------------------------------------------------- cart, details, gifts
  /** The cart's items, in the order of the catalogue. */
  cartItems() { return [...this.cart].map((sn) => this.bySN.get(sn)).filter(Boolean); }
  toggleCart(c) { if (this.cart.has(c.SN)) this.cart.delete(c.SN); else if (this.rules(c).buy) this.cart.add(c.SN); }
  /** Everything in the cart, one purchase after another (as the preview's Buy All does). */
  async buyCart() {
    if (this.busy) return;
    const items = this.cartItems().filter((c) => this.rules(c).buy);
    if (!items.length) { this.alert('There is nothing in the cart.'); return; }
    const total = items.reduce((t, c) => t + c.Price, 0), mask = this.walletsFor(total);
    if (!mask) { this.alert("You don't have enough cash."); return; }
    for (const c of items) {
      if (this.owns(c)) {
        if (!c.Price) { this.alert('You may not purchase the item since you already have it.'); return; }
        if (!(await this.alert('You already have the item(s) selected. Are\nyou sure you want to buy the item(s) again?', true))) return;
        break;
      }
      const warn = await this.buyWarning(c);
      if (warn) { if (!(await this.alert(warn, true))) return; break; }
    }
    const wallet = await this.dialog({ mode: 1, items, text: `Total ${total} NX.\nMake purchase?`, wallets: mask });
    if (!wallet || !this.begin()) return;
    this.multi = { items, wallet, left: items.length, got: [] };
    this.cart.clear();
    const c = items[--this.multi.left];
    this.g.net?.csBuy(wallet, c.SN, c.ItemId);
  }
  /** A crate (or the Cash Shop Surprise) opens in the CASHSHOP SURPRISE window; `auto` starts at once: 'one' or 'all'. */
  async openSurprise(box, auto = null) {
    if (this.gachapon || !this.G) return;
    const w = (this.gachapon = new ClassicCrateWin(this, box));
    await this.mgr.assets.preload(w.frames());
    this.mgr.show(w);
    if (auto) w.go(auto === 'all' ? MAX_USE : 1);
  }
  /** The server's answer to opening one: the base keeps the locker and the counts, the window shows it. */
  surprise(e) {
    super.surprise(e);
    if (e.failed) this.gachapon?.failed?.();
  }
  /** A crate bought: "Would you like to use it now?" instead of the plain notice. */
  bought(item) {
    if (!isCrate(item.itemId) || this.multi || !this.G) { super.bought(item); return; }
    this.inv.push(item);
    this.showLockerEnd();
    sfx.play('UI/BuyShopItem');
    this.askUse(item);
  }
  async askUse(item) {
    const w = new ClassicUseDialog(this, item, () => {});
    const act = await new Promise((done) => { w.done = done; this.mgr.assets.preload(w.frames()).then(() => this.mgr.show(w)); });
    if (act) this.openSurprise(item, act);
  }
  /** A package's contents, in the file's package box. */
  async showPackage(c) {
    if (!c || !this.isPackage(c)) return;
    await new Promise((done) => this.mgr.show(new ClassicPackageDialog(this, c, done)));
  }
  /** An item's details: buy it, give it, or put it on the wish list (or take it off). */
  async detail(c) {
    if (!c) return;
    const wished = this.wish.includes(c.SN), w = new ClassicDetailDialog(this, c, wished, () => {});
    const act = await new Promise((done) => { w.done = done; this.mgr.show(w); });
    if (act === 'buy') this.buy(c);
    else if (act === 'gift') this.gift(c);
    else if (act === 'wish') { if (wished) this.removeWish(c); else this.addWish(c); }
  }
  /** A gift to one person: the birthday code, NX Prepaid, the form, then the purchase asks and the gift goes. */
  async gift(c) {
    if (!c) return;
    if (!this.available) { this.alert('The Cash Shop is not available now.'); return; }
    if (this.busy || !c.Price) return;
    if ((this.cash.prepaid || 0) < c.Price) { this.alert("You don't have enough NX Prepaid"); return; }
    const birthday = await this.askBirthday();
    if (birthday === null) return;
    const r = await new Promise((done) => this.mgr.show(new ClassicGiftDialog(this, c, done)));
    if (!r) return;
    const total = r.to.length * c.Price;
    if (total > (this.cash.prepaid || 0)) { this.alert("You don't have enough cash."); return; }
    if (!(await this.dialog({ mode: 2, items: [c], text: '', wallets: 4 }))) return;
    this.giftRun = { birthday, sn: c.SN, to: r.to, message: r.message, i: 0, sent: [], total: 0, name: '' };
    this.nextGift();
  }
  /** Gifts waiting for you: each opens its note in turn and OK answers the sender. */
  async receivedGifts(gifts) {
    for (let i = 0; i < gifts.length; i++) {
      const g = gifts[i];
      const reply = await new Promise((done) => this.mgr.show(new ClassicGiftNoteDialog(this, g, done)));
      if (reply === null) continue;
      this.g.net?.giftReply(g.from, reply, i, g.cashId);
      await this.alert('The note has successfully been sent');
    }
  }
  /** The inventory panel's items: the cash ones, the Cash tab with the rest and the Deco tab with the equipment. */
  invItems() {
    const out = [];
    for (const type of this.itab2 ? [1] : [2, 3, 4, 5]) {
      const inv = this.g.inventory?.[type] || {};
      for (const slot of Object.keys(inv).map(Number).sort((a, b) => a - b)) if (inv[slot]?.cashId) out.push(inv[slot]);
    }
    return out;
  }
  tooltip(lx, ly) {
    const sid = this.ready && this.slotItemAt(lx, ly);
    if (sid) return { item: { id: sid, cs: true } };
    const h = this.ready && this.hit(lx, ly);
    if (!h) return null;
    if (h.item && lx < h.cx + 80) return { item: this.tipItem(h.item) };
    if (h.cash) { const c = h.cash; return { item: { id: c.itemId, quantity: c.quantity, cashId: c.cashId, from: c.from || '', expiration: c.expiration } }; }
    if (h.inv) return { item: h.inv };
    return null;
  }

  // ---------------------------------------------------------------- dialogs (Classic has no CSNotice art: the ordinary boxes do)
  alert(text, cancel = false) { return cancel ? this.mgr.confirm(String(text)) : this.mgr.notice(String(text)).then(() => true); }
  /** The purchase box: asks, then answers with the wallet to pay from (NX Prepaid, else NX Credit, else Maple Points). */
  async dialog(opts) {
    const c = opts.items[0], unit = isMesoSN(c.SN) ? 'mesos' : 'NX';
    const qty = c.Count > 1 ? ` x${c.Count}` : '';   // a bundle says how many it is
    const ok = await this.mgr.confirm(opts.items.length > 1 ? String(opts.text) : opts.mode === 2 ? `Send [${this.nameOf(c)}]${qty} as a gift for ${fmt(c.Price)} NX?` : `Buy [${this.nameOf(c)}]${qty} for ${fmt(c.Price)} ${unit}?`);
    if (!ok) return 0;
    const m = opts.wallets;
    return !m ? true : m & 4 ? 4 : m & 1 ? 1 : 2;
  }

  // ---------------------------------------------------------------- drawing
  /** (Text that goes on the buttons is drawn after them.) */
  draw(ctx) {
    super.draw(ctx);
    if (!this.ready) return;
    ctx.save(); ctx.translate(this.x, this.y);   // the window's own place: the view is not always the size the art was drawn for
    for (const f of this.late || []) f();
    ctx.restore();
  }
  body(ctx) {
    const m = this.mgr, im = (n) => m.image(n);
    if (!this.ready) { this.text(ctx, 'Loading the Cash Shop...', UI_W / 2, UI_H / 2, { align: 'center', color: '#fff', size: 12 }); return; }
    const C = this.C, X = C.context, P = C.preview, late = (this.late = []);
    const put = (node, x, y) => { const i = im(node); if (i) ctx.drawImage(i, x, y); };
    const o = (node) => node?.origin || [0, 0];
    const putO = (node) => put(node, -o(node)[0], -o(node)[1]);
    putO(C.backgrnd);
    // preview
    putO(P.backgrnd); putO(P[`layer:preview_back${this.pvBack || 0}`]);
    this.drawAvatar(ctx);
    this.drawPreviewPanel(ctx, putO, late);
    // locker
    putO(C.cashLocker.backgrnd); putO(C.cashLocker['canvas:itemSlot']);
    this.drawLocker(ctx);
    // categories
    putO(X.backgrnd); putO(X.categoryBar[this.tab]);
    const T = X['tab:category'];
    this.cats.forEach((c, i) => {
      const on = i === this.tab, n = (on ? T.selected : T.normal)[i];
      // the tabs stand on the bar: all share one bottom edge, the selected one rising higher
      const ti = im(n); put(n, this.tabX(i), T.lt[1] + 32 - (ti?.height || 34));
    });
    // sub-categories
    // sub-categories: bold black names on the light bar, from under the first tab, the current one bold
    const subs = this.subs(), sx = X['vector:subcategory_lt'];
    ctx.font = "bold 14px Arial";
    let cx = sx[0] + 6;
    this.subRects = subs.map((s, i) => {
      const w = ctx.measureText(s.name).width, on = i === this.sub;
      uiText(ctx, s.name, cx, sx[1] + 1, { color: on ? "#000" : "#1d3557", size: 14, bold: on });
      const r = [cx - 10, w + 20]; cx += w + 40;
      return r;
    });
    // search
    putO(X['layer:searchBackgrnd']);
    placeBox(this, this.searchBox, X['edit:searchEntity'].lt[0], X['edit:searchEntity'].lt[1] - 1);
    // the inventory
    this.drawInven(ctx, putO, put);
    // the cards
    const list = this.list(), S = C.saleEntry;
    for (let i = 0; i < PER_PAGE; i++) {
      const { x, y } = this.cellAt(i), c = this.cellItem(i), b = this.cells[i].buy;
      b.visible = !!c; this.cells[i].detail.visible = !!c;
      if (!c) continue;
      b.x = x; b.y = y;
      const r = this.rules(c);
      b.enabled = r.buy && !this.busy;
      put(S.backgrnd, x, y);
      if ((this.bp?.sn === c.SN || (this.cp?.sn === c.SN && this.crateMode())) && true) late.push(() => { ctx.strokeStyle = '#5de3f5'; ctx.lineWidth = 2; ctx.strokeRect(x + 1, y + 1, 234, 86); ctx.lineWidth = 1; });
      this.cells[i].detail.visible = this.isPackage(c); this.cells[i].detail.x = x; this.cells[i].detail.y = y;   // the magnifier is for packs and crates
      const tag = c.Priority >= 110 ? S.tag.hot : c.discount || c.Discount ? S.tag.sale : null;   // HOT: the shop's top-priority items
      if (tag) late.push(() => putO2(ctx, im(tag), x + 8, y + 6));   // over the icon
      // the basket at the icon tile's top-right: adds the item to the cart (lit while it is in it)
      // (the cart is switched off: no basket)
      // the icon at twice its size, standing on the tile's floor, centred in the tile
      const icn = m.icon(c.ItemId), iim = m.image(icn);
      if (iim) { ctx.save(); ctx.imageSmoothingEnabled = false; ctx.drawImage(iim, Math.round(x + 43 - iim.width), y + S.posIcon[1] - iim.height * 2, iim.width * 2, iim.height * 2); ctx.restore(); }
      const was = c.originalPrice > c.Price ? c.originalPrice : 0;
      uiText(ctx, clipText(ctx, this.nameOf(c), c.Count > 1 ? 104 : 134, 13), x + 90, y + 11, { color: '#000', size: 13 });
      if (c.Count > 1) uiText(ctx, `(${c.Count})`, x + 223, y + 11, { color: '#333', size: 12, align: 'right' });
      if (c.Period) uiText(ctx, `${c.Period} days`, x + 91, y + 42, { color: '#333', size: 12, base: 'middle' });
      if (was) {
        // a discount: the old price struck through above the price, and its percentage on the price bar's left
        const ow = `${fmt(was)} NX`, tx = x + S.posOriginalPrice[0], ty = y + 42;
        uiText(ctx, ow, tx, ty, { color: '#555', size: 12, align: 'right', base: 'middle' });
        ctx.font = '12px Arial'; const w = ctx.measureText(ow).width;
        ctx.fillStyle = '#555'; ctx.fillRect(Math.round(tx - w), ty, Math.round(w), 1);
        const bk = im(S.discountRateBack), bx = x + 88, by = y + 59;   // inside the price bar's left end, drawn over the button
        if (bk) late.push(() => { ctx.drawImage(bk, bx, by); uiText(ctx, `${Math.round((1 - c.Price / was) * 100)}%`, bx + 12, by + 2, { color: "#fff", size: 9, bold: true, align: "center" }); });
      }
      late.push(() => uiText(ctx, `${fmt(c.Price)} NX`, x + 157, y + 66, { color: b.enabled ? '#222' : '#777', size: 13, align: 'center', base: 'middle' }));   // centred on the buy button (134 x 21 at 90, 55)
    }
    // pager: the page numbers under the cards, the current one bright (as the shop's own list does)
    const n = Math.max(1, this.pages()), first = Math.max(0, Math.min(this.page - 4, n - 9)), last = Math.min(n, first + 9), PY = this.pagerY();
    ctx.font = '13px Arial'; const wd = (t) => ctx.measureText(t).width;
    const parts = []; for (let p = first; n > 1 && p < last; p++) { if (p > first) parts.push({ t: '|', sep: true }); parts.push({ t: String(p + 1), p }); }
    const total = parts.reduce((t, q) => t + wd(q.t) + 12, -12);
    let px = Math.round(815 - total / 2);
    this.pageRects = [];
    for (const q of parts) {
      const w = wd(q.t);
      uiText(ctx, q.t, px, PY, { color: q.p === this.page ? '#fff' : '#9fb3d6', size: 13, bold: q.p === this.page });
      if (!q.sep) this.pageRects.push([px - 5, w + 10, q.p]);
      px += w + 12;
    }
    if (!list.length) { put(C.context['layer:noResultsFound'], 783, 373); uiText(ctx, this.subs()[this.sub]?.search ? 'No results found.' : 'There are no items here.', 812, 450, { color: '#fff', size: 13, align: 'center' }); }
    this.drawBeauty(ctx, put);
    this.drawCrate(ctx, put);
    // NX
    const nx = this.cash.credit + this.cash.prepaid;
    late.push(() => {
      uiText(ctx, 'NX', X['vector:nxLabel'][0], X['vector:nxLabel'][1], { color: '#000', size: 12 });
      uiText(ctx, fmt(nx), X['vector:nxValue'][0], X['vector:nxValue'][1], { color: '#000', size: 12, align: 'right' });
      uiText(ctx, 'Maple Points', X['vector:leafPointLabel'][0], X['vector:leafPointLabel'][1], { color: '#000', size: 12 });
      uiText(ctx, fmt(this.cash.maplePoint), X['vector:leafPointValue'][0], X['vector:leafPointValue'][1], { color: '#000', size: 12, align: 'right' });
    });
  }
  /** Your character in the preview's frame (243x171 at (183, 121)), standing. */
  /** The item inventory under the locker: Cash and Deco tabs, 6 by 3 slots, a scroll bar and Move to Locker. */
  drawInven(ctx, putO, put) {
    const I = this.C.itemInven, m = this.mgr, G = INVEN;
    putO(I.backgrnd); putO(I['canvas:itemSlot']);
    const t = I['tab:inven'], w = (t.rb[0] - t.lt[0]) / 2;
    [0, 1].forEach((i) => put((i === this.itab2 ? t.selected : t.normal)[i], t.lt[0] + w * i, t.lt[1]));
    const items = this.invItems();
    if (this.isel2 && !items.includes(this.isel2)) this.isel2 = null;
    for (let i = 0; i < G.cols * G.rows; i++) {
      const it = items[this.ifirst2 * G.cols + i];
      if (!it) continue;
      const x = G.x + (i % G.cols) * G.w, y = G.y + Math.floor(i / G.cols) * G.h;
      m.drawIcon(ctx, m.icon(it.id), x + 2, y + 2, it.id);
      if (it.quantity > 1) m.count(ctx, it.quantity, x + 2, y + 22);
      if (this.isel2 === it) { ctx.strokeStyle = '#ffe45c'; ctx.strokeRect(x + 1.5, y + 1.5, 34, 34); }
    }
    this.scrollbar(ctx, G.bar[0], G.bar[1], G.bar[2], this.ifirst2, Math.ceil(items.length / G.cols), G.rows, m.B.VScr4);
  }
  /** The locker's items, 6 by 2, scrolled by rows. */
  drawLocker(ctx) {
    const m = this.mgr, L = LOCKER;
    for (let i = 0; i < L.cols * L.rows; i++) {
      const it = this.inv[this.cfirst * L.cols + i];
      if (!it) continue;
      const x = L.x + (i % L.cols) * L.w, y = L.y + Math.floor(i / L.cols) * L.h;
      m.drawIcon(ctx, m.icon(it.itemId), x + 2, y + 2, it.itemId);
      if (it.quantity > 1) m.count(ctx, it.quantity, x + 2, y + 22);   // a stack's size, as in the item inventory
      if (this.csel === it) { ctx.strokeStyle = '#ffe45c'; ctx.strokeRect(x + 1.5, y + 1.5, 34, 34); }
    }
    this.scrollbar(ctx, L.bar[0], L.bar[1], L.bar[2], this.cfirst, Math.ceil(this.inv.length / L.cols), L.rows, m.B.VScr4);
  }

  // ---------------------------------------------------------------- mouse
  hit(lx, ly) {
    const T = this.C?.context?.['tab:category'];
    if (T && ly >= T.lt[1] && ly < T.rb[1]) {
      for (let i = this.cats.length - 1; i >= 0; i--) { const x = this.tabX(i); if (lx >= x && lx < x + 83) return { tab: i }; }
    }
    for (const [i, [x, w]] of (this.subRects || []).entries()) if (lx >= x && lx < x + w && ly >= 126 && ly < 148) return { sub: i };
    if (ly >= this.pagerY() - 10 && ly < this.pagerY() + 12) for (const [x, w, p] of this.pageRects || []) if (lx >= x && lx < x + w) return { page: p };
    for (let i = 0; i < PER_PAGE; i++) {
      const { x, y } = this.cellAt(i), c = this.cellItem(i);
      if (c && lx >= x && lx < x + 235 && ly >= y && ly < y + 87) return { item: c, cx: x };
    }
    const G = INVEN, T2 = this.C.itemInven['tab:inven'];
    if (ly >= T2.lt[1] && ly < T2.rb[1] && lx >= T2.lt[0] && lx < T2.rb[0]) return { itab2: lx < (T2.lt[0] + T2.rb[0]) / 2 ? 0 : 1 };
    if (lx >= G.x && ly >= G.y && lx < G.x + G.cols * G.w && ly < G.y + G.rows * G.h) {
      const i = Math.floor((ly - G.y) / G.h) * G.cols + Math.floor((lx - G.x) / G.w);
      return { inv: this.invItems()[this.ifirst2 * G.cols + i] || null };
    }
    const L = LOCKER;
    if (lx >= L.x && ly >= L.y && lx < L.x + L.cols * L.w && ly < L.y + L.rows * L.h) {
      const i = Math.floor((ly - L.y) / L.h) * L.cols + Math.floor((lx - L.x) / L.w);
      return { cash: this.inv[this.cfirst * L.cols + i] || null };
    }
    return null;
  }
  down(lx, ly) {
    if (this.slotDown(lx, ly)) return;
    if (!this.ready) return;
    if (this.beautyDown(lx, ly) || this.crateDown(lx, ly)) return;
    const L = LOCKER, cs = this.scrollClick(lx, ly, ...L.bar, this.cfirst, Math.ceil(this.inv.length / L.cols), L.rows, this.mgr.B.VScr4);
    if (cs !== null) { this.cfirst = cs; return; }
    const I = INVEN, items = this.invItems(), is = this.scrollClick(lx, ly, ...I.bar, this.ifirst2, Math.ceil(items.length / I.cols), I.rows, this.mgr.B.VScr4);
    if (is !== null) { this.ifirst2 = is; return; }
    const h = this.hit(lx, ly);
    if (!h) return;
    if (h.itab2 !== undefined) { if (h.itab2 !== this.itab2) { this.itab2 = h.itab2; this.ifirst2 = 0; this.isel2 = null; sfx.play('UI/Tab'); } }
    else if (h.inv !== undefined) this.isel2 = h.inv;
    else if (h.check) { this.toggleCart(h.check); sfx.play('UI/BtMouseClick'); }
    else if (h.tab !== undefined) this.setTab(h.tab);
    else if (h.item) this.pickCard(h.item);
    else if (h.sub !== undefined) { this.bp = null; this.cp = null; this.sub = h.sub; this.page = 0; sfx.play('UI/BtMouseClick'); }
    else if (h.page !== undefined) { this.page = h.page; sfx.play('UI/BtMouseClick'); }
    else if (h.cash !== undefined) this.csel = h.cash;
  }
  up() { this.beautyUp(); }
  dblclick(lx, ly) {
    const h = this.ready && this.hit(lx, ly);
    if (!h) return;
    if (h.cash && isCrate(h.cash.itemId)) this.openSurprise(h.cash);
    else if (h.cash) this.takeOut(h.cash);
    else if (h.inv) this.putIn({ cashId: h.inv.cashId, id: h.inv.id });
    else if (h.item) this.tryOn(h.item);
  }
  wheel(dy) {
    if (this.beautyWheel(dy) || this.crateWheel(dy)) return;
    const x = this.mgr.mouse.x - this.x, y = this.mgr.mouse.y - this.y, d = Math.sign(dy);
    if (x < 440 && y >= 550) this.ifirst2 = Math.max(0, Math.min(Math.max(0, Math.ceil(this.invItems().length / INVEN.cols) - INVEN.rows), this.ifirst2 + d));
    else if (x < 440 && y >= 400) this.cfirst = Math.max(0, Math.min(Math.ceil(this.inv.length / LOCKER.cols) - LOCKER.rows, this.cfirst + d));
    else if (x >= 450) this.setPage(this.page + d);
  }
  key(e) {
    if (e.key !== 'Escape') return;
    this.alert('Are you sure you want to leave the Cash Shop?', true).then((ok) => { if (ok) this.g.leaveCashShop(); });
  }
}
/** An image with its own origin applied (a sticker's origin is minus its place on the card). */
function putO2(ctx, img, x, y) { if (img) ctx.drawImage(img, x, y); }

for (const [key, d] of Object.entries(Object.getOwnPropertyDescriptors(ClassicBeauty.prototype))) if (key !== 'constructor') Object.defineProperty(ClassicCashShopWin.prototype, key, d);
for (const [key, d] of Object.entries(Object.getOwnPropertyDescriptors(ClassicCratePanel.prototype))) if (key !== 'constructor') Object.defineProperty(ClassicCashShopWin.prototype, key, d);
for (const [key, d] of Object.entries(Object.getOwnPropertyDescriptors(ClassicPreviewPanel.prototype))) if (key !== 'constructor') Object.defineProperty(ClassicCashShopWin.prototype, key, d);
