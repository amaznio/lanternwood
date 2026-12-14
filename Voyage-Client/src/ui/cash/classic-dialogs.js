/**
 * The Classic Cash Shop's own boxes (UI/CashShopUI.img): the gift form (sendGift), the gift received (receiveGift) and
 * an item's details. Each is modal, centred, and answers through its callback.
 */
import { Win, allCanvases } from '../kit/win.js';
import { uiText, editBox, placeBox, wrapText } from '../kit/wzui.js';
import { fmt } from '../../data/data.js';
import { itemDesc } from '../../data/data.js';
import { UI_W, UI_H } from '../../render/view.js';

const mid = (n) => Math.round((n) / 2);

/** What a box needs preloaded: its background and the art of its buttons. */
export function classicBoxFrames(...nodes) { return nodes.flatMap((n) => allCanvases(n)); }

/** The gift form: who to (one name), a two-line message, the item and its price. Resolves { to, message } or null. */
export class ClassicGiftDialog extends Win {
  constructor(shop, c, done) {
    const mgr = shop.mgr, G = shop.C.sendGift;
    super(mgr, G.backgrnd, mid(UI_W - 265), mid(UI_H - 219));
    this.closeBtn.visible = false;
    this.shop = shop; this.c = c; this.done = done; this.modal = true;
    this.to = editBox(shop, 231, 14, 12);
    this.lines = [editBox(shop, 231, 14, 34), editBox(shop, 231, 14, 34)];
    this.fields = [this.to, ...this.lines];
    this.focus = this.to;
    this.fields.forEach((f, i) => {
      f.el.addEventListener('focus', () => { this.focus = f; });
      f.el.addEventListener('keydown', (e) => {
        e.stopPropagation();
        if (e.key === 'Tab') { e.preventDefault(); this.fields[(i + 1) % 3].focus(); }
      });
    });
    this.button(G['button:confirm'], 0, 0, () => this.ok());
    this.button(G['button:cancel'], 0, 0, () => this.finish(null));
  }
  async ok() {
    const to = this.to.value.trim(), l1 = this.lines[0].value.trim(), l2 = this.lines[1].value.trim();
    if (!to) { this.shop.alert('Please enter the name of the recipient.'); return; }
    if ((await this.shop.g.cursed(l1)) || (await this.shop.g.cursed(l2))) { this.shop.alert('Cursing is not allowed.'); return; }
    if (!l1 && !l2) { this.shop.alert('Please enter the message.'); return; }
    this.finish({ to: [to], message: `${l1}\n${l2}` });
  }
  finish(v) { if (this.answered) return; this.answered = true; for (const f of this.fields) f.remove(); this.mgr.close(this); this.done(v); }
  key(e) {
    if (e.key === 'Escape') this.finish(null);
    else if (e.key === 'Enter') { if (this.focus === this.to) this.lines[0].focus(); else if (this.focus === this.lines[0] && !this.lines[1].value) this.lines[1].focus(); else this.ok(); }
  }
  body(ctx) {
    const G = this.shop.C.sendGift, c = this.c, V = (k) => G[`vector:${k}`];
    placeBox(this, this.to, 15, 103); placeBox(this, this.lines[0], 15, 142); placeBox(this, this.lines[1], 15, 158);
    if (!this.focused) { this.focused = true; setTimeout(() => this.to.focus(), 0); }
    this.mgr.drawIcon(ctx, this.mgr.icon(c.ItemId), V('itemslot')[0], V('itemslot')[1], c.ItemId);
    uiText(ctx, this.shop.nameOf(c), V('itemname')[0], V('itemname')[1], { color: '#000', size: 12 });
    uiText(ctx, c.Period ? `Available for ${c.Period} days` : 'Unlimited', V('expire')[0], V('expire')[1], { color: '#333', size: 11 });
    uiText(ctx, `${fmt(c.Price)} NX`, V('price')[0], V('price')[1], { color: '#000', size: 12 });
    uiText(ctx, 'Recipient', V('recipient')[0], V('recipient')[1], { color: '#000', size: 12 });
    uiText(ctx, 'Message', V('giftmessage')[0], V('giftmessage')[1], { color: '#000', size: 12 });
  }
}

/** A gift that came for you: who sent it and what they wrote; OK answers them with the reply (empty too), Esc leaves it. */
export class ClassicGiftNoteDialog extends Win {
  constructor(shop, g, done) {
    const mgr = shop.mgr, R = shop.C.receiveGift;
    super(mgr, R.backgrnd, mid(UI_W - 265), mid(UI_H - 219));
    this.closeBtn.visible = false;
    this.shop = shop; this.gift = g; this.done = done; this.modal = true;
    this.lines = [editBox(shop, 231, 14, 36), editBox(shop, 231, 14, 36)];
    this.lines.forEach((f, i) => f.el.addEventListener('keydown', (e) => { e.stopPropagation(); if (e.key === 'Tab') { e.preventDefault(); this.lines[1 - i].focus(); } }));
    this.button(R['button:accept'], 0, 0, () => this.ok());
    this.button(R['button:cancel'], 0, 0, () => this.finish(null));
    const msg = String(g.message || ''), at = msg.indexOf('\n');
    this.msg = at < 0 ? [msg, ''] : [msg.slice(0, at).replace(/\r$/, ''), msg.slice(at + 1)];
  }
  async ok() {
    const t = `${this.lines[0].value.trim()}\n${this.lines[1].value.trim()}`.replace(/\n$/, '');
    if (await this.shop.g.cursed(t)) { this.shop.alert('Cursing is not allowed.'); return; }
    this.finish(t);
  }
  finish(v) { if (this.answered) return; this.answered = true; for (const f of this.lines) f.remove(); this.mgr.close(this); this.done(v); }
  key(e) { if (e.key === 'Escape') this.finish(null); else if (e.key === 'Enter') this.ok(); }
  body(ctx) {
    const R = this.shop.C.receiveGift, V = (k) => R[`vector:${k}`], id = this.gift.itemId;
    placeBox(this, this.lines[0], 15, 142); placeBox(this, this.lines[1], 15, 158);
    if (!this.focused) { this.focused = true; setTimeout(() => this.lines[0].focus(), 0); }
    this.mgr.drawIcon(ctx, this.mgr.icon(id), V('itemslot')[0], V('itemslot')[1], id);
    uiText(ctx, this.mgr.itemName(id) || '', V('itemname')[0], V('itemname')[1], { color: '#000', size: 12 });
    uiText(ctx, this.gift.from || '', V('sender')[0], V('sender')[1], { color: '#2000ff', size: 12 });
    uiText(ctx, 'sent you a present.', V('labelSent')[0], V('labelSent')[1], { color: '#000', size: 12 });
    this.msg.forEach((l, i) => uiText(ctx, l, V('giftmessage')[0], V('giftmessage')[1] + 16 * i, { color: '#000', size: 12 }));
    uiText(ctx, 'Reply', V('labelReply')[0], V('labelReply')[1], { color: '#000', size: 12 });
  }
}

/**
 * An item's details: its picture, name, what it says, what it costs and for how long, with Buy, Gift, the wish list and
 * Close. Resolves with 'buy', 'gift', 'wish' or null.
 */
export class ClassicDetailDialog extends Win {
  constructor(shop, c, wished, done) {
    super(shop.mgr, null, mid(UI_W - 320), mid(UI_H - 250));
    this.closeBtn.visible = false;
    this.w = 320; this.h = 250; this.modal = true;
    this.shop = shop; this.c = c; this.done = done; this.desc = '';
    const rules = shop.rules(c);
    this.acts = [['Buy', 'buy', rules.buy], ['Gift', 'gift', rules.gift !== false && !!c.Price], ['Close', null, true]];
    itemDesc(shop.mgr.assets, c.ItemId).then((d) => { this.desc = String(d || '').replace(/#[a-z]?/g, '').replace(/\\n/g, '\n'); });
  }
  finish(v) { if (this.answered) return; this.answered = true; this.mgr.close(this); this.done(v); }
  key(e) { if (e.key === 'Escape' || e.key === 'Enter') this.finish(null); }
  rect(i) { return [[10, 216, 62, 22], [76, 216, 62, 22], [142, 216, 104, 22], [248, 216, 62, 22]][i]; }
  down(lx, ly) {
    this.acts.forEach(([, v, on], i) => { const [x, y, w, h] = this.rect(i); if (on && lx >= x && lx < x + w && ly >= y && ly < y + h) this.finish(v); });
  }
  body(ctx) {
    const c = this.c, s = this.shop;
    ctx.fillStyle = '#dbe9f7'; ctx.fillRect(0, 0, this.w, this.h);
    ctx.strokeStyle = '#4f86c6'; ctx.lineWidth = 3; ctx.strokeRect(1.5, 1.5, this.w - 3, this.h - 3); ctx.lineWidth = 1;
    ctx.fillStyle = '#fff'; ctx.fillRect(14, 14, 66, 66); ctx.strokeStyle = '#4f86c6'; ctx.strokeRect(14.5, 14.5, 66, 66);
    s.drawBigIcon(ctx, c, 28, 74);
    uiText(ctx, s.nameOf(c), 92, 16, { color: '#000', size: 13 });
    uiText(ctx, `${fmt(c.Price)} NX${c.Count > 1 ? `   x${c.Count}` : ''}`, 92, 36, { color: '#a02000', size: 12 });
    uiText(ctx, c.Period ? `Available for ${c.Period} days` : 'No expiry', 92, 52, { color: '#333', size: 11 });
    ctx.fillStyle = '#fff'; ctx.fillRect(14, 90, this.w - 28, 116); ctx.strokeStyle = '#4f86c6'; ctx.strokeRect(14.5, 90.5, this.w - 29, 116);
    const lines = this.desc.split('\n').flatMap((l) => (l ? wrapText(ctx, l, this.w - 44, 12) : ['']));
    lines.slice(0, 7).forEach((l, i) => uiText(ctx, l, 22, 96 + i * 15, { color: '#222', size: 12 }));
    this.acts.forEach(([label, , on], i) => {
      const [x, y, w, h] = this.rect(i);
      ctx.fillStyle = on ? '#4f86c6' : '#9aa9bb'; ctx.fillRect(x, y, w, h);
      uiText(ctx, label, x + w / 2, y + 5, { color: '#fff', size: 11, align: 'center' });
    });
  }
}

/** A package's contents (UI/CashShopUI.img packageDetail): its picture, name and item count, then each item's icon, name and count. */
export class ClassicPackageDialog extends Win {
  constructor(shop, c, done) {
    const D = shop.C.packageDetail, items = shop.contents(c).filter((x) => x.ItemId);
    const rows = Math.max(1, Math.ceil(items.length / 2)), body = rows * (D.entity.h + D.entity.margin) + 4;
    super(shop.mgr, null, mid(UI_W - 398), mid(UI_H - (118 + body + 17)));
    this.closeBtn.visible = false;
    this.w = 398; this.h = 118 + body + 17; this.modal = true;
    this.shop = shop; this.c = c; this.items = items; this.D = D; this.bodyH = body; this.done = done;
    this.button(D['button:close'], 0, 0, () => this.finish());
  }
  finish() { if (this.answered) return; this.answered = true; this.mgr.close(this); this.done(null); }
  key(e) { if (e.key === 'Escape' || e.key === 'Enter') this.finish(); }
  /** The item under a point of the list (its box), or null. */
  itemAt(lx, ly) {
    const E = this.D.entity, ox = this.D['vector:entity_offset'][0];
    for (let i = 0; i < this.items.length; i++) {
      const x = ox + (i % 2) * (E.w + E.margin), y = 118 + Math.floor(i / 2) * (E.h + E.margin);
      if (lx >= x && lx < x + E.w && ly >= y && ly < y + E.h) return this.items[i];
    }
    return null;
  }
  /** A click on an item tries it on the shop's preview character (pets, effects, faces and rings as a double-click would). */
  down(lx, ly) {
    const it = this.itemAt(lx, ly);
    if (!it) return;
    const kind = Math.floor(it.ItemId / 10000);
    if (kind === 500 || kind === 501 || kind === 516 || kind === 111) this.shop.tryOn({ ItemId: it.ItemId });
    else this.shop.tryPrize(it.ItemId);
  }
  tooltip(lx, ly) {
    const it = this.itemAt(lx, ly);
    return it ? { item: { id: it.ItemId, cs: true } } : null;
  }
  body(ctx) {
    const D = this.D, s = this.shop, m = this.mgr, im = (n) => m.image(n), put = (n, x, y, h) => { const i = im(n); if (i) { if (h) ctx.drawImage(i, x, y, i.width, h); else ctx.drawImage(i, x, y); } };
    put(D.backgrnd_t, 0, 0); put(D.backgrnd_c, 0, 118, this.bodyH); put(D.backgrnd_b, 0, 118 + this.bodyH);
    s.drawBigIcon(ctx, this.c, D['vector:icon'][0], D['vector:icon'][1]);
    uiText(ctx, s.nameOf(this.c), D['vector:packageName'][0], D['vector:packageName'][1], { color: '#fff', size: 18, base: 'middle' });
    uiText(ctx, `${this.items.length} Items`, D['vector:entityCount'][0], D['vector:entityCount'][1], { color: '#fff', size: 14, base: 'middle' });
    const E = D.entity, ox = D['vector:entity_offset'][0];
    this.items.forEach((it, i) => {
      const x = ox + (i % 2) * (E.w + E.margin), y = 118 + Math.floor(i / 2) * (E.h + E.margin);
      put(E.backgrnd, x, y);
      const icn = m.icon(it.ItemId), iim = m.image(icn);
      if (iim) ctx.drawImage(iim, x + E.icon[0], y + E.icon[1] - iim.height);
      const text = `${m.itemName(it.ItemId) || ''} x${it.Count || 1}`;
      wrapText(ctx, text, E.w - E.name[0] - 6, 13).slice(0, 2).forEach((l, k) => uiText(ctx, l, x + E.name[0], y + E.name[1] + k * 15, { color: '#000', size: 13 }));
    });
  }
}
