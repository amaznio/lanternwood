/**
 * The Equipment window (UIWindow.img/Equip): what you wear, and your pets' equipment.
 */
import { isScroll } from '../../data/data.js';
import { sfx } from '../../data/audio.js';
import { Win, allCanvases } from '../kit/win.js';

// ==================================================================== Equipment
/**
 * Equip.img backgrnd 175x304: a 5-column grid of 33px cells, columns from x 5, rows from y 35
 * (separators at x 4/37/70/103/136/169 and y 34/67/100/...). Slot cell = [column, row].
 */
const EQUIP_CELLS = {
  [-1]: [1, 0], [-49]: [0, 1], [-2]: [1, 1], [-12]: [3, 1], [-13]: [4, 1], [-3]: [2, 2], [-4]: [3, 2],
  [-9]: [0, 3], [-5]: [1, 3], [-17]: [2, 3], [-11]: [3, 3], [-10]: [4, 3],
  [-8]: [0, 4], [-6]: [1, 4], [-50]: [2, 4], [-15]: [3, 4], [-16]: [4, 4], [-7]: [2, 5],
  [-18]: [0, 6], [-19]: [1, 6], [-20]: [2, 6], [-14]: [3, 6],
};
/**
 * Equip.img pet (177x181), opened beside the window by BtPetEquipShow: a 4-column grid of 33px cells from
 * (13, 12), labelled HP POC / PET HP / MP POC / PET MP, ITEM POC / MESO MAG, ITEM IGNORE / PICK UP / POS /
 * PET EQUIP, MOVE UP / PET RING x2. BtPet1-3 below pick whose equipment it shows. PET HP / PET MP hold the
 * potions the lead pet drinks.
 */
const PET_CELL = { pouchHp: [0, 0], potionHp: [1, 0], pouchMp: [2, 0], potionMp: [3, 0], pouch: [0, 1], magnet: [1, 1],
  ignore: [0, 2], scales: [1, 2], binocular: [2, 2], acc: [3, 2], boots: [0, 3], label: [2, 3], quote: [3, 3] };
const PET_X = 175;
/**
 * MapleStory Classic World's Equipment.img: a 174x308 frame with three tabs (Equip, Cash, Beauty), the equip and cash
 * panels drawn at childwnd_lt (3, 45) with named 32x32 slots. Only nine worn slots plus the cash twins exist there.
 */
const CLASSIC_EQUIP = { cap: -1, earacc: -4, clothes: -5, pants: -6, shoes: -7, gloves: -8, cape: -9, shield: -10, weapon: -11 };
const CLASSIC_CASH = { cap: -101, faceacc: -102, eyeacc: -103, earacc: -104, ring1: -112, ring2: -113, ring3: -115, ring4: -116,
  clothes: -105, pants: -106, shoes: -107, gloves: -108, cape: -109, shield: -110, weapon: -111 };
const CLASSIC_TABS = [33, 33, 40];
export class EquipWin extends Win {
  constructor(mgr) {
    const C = mgr.EQ?.equip ? mgr.EQ : null;
    super(mgr, C ? C.backgrnd : mgr.W.Equip.backgrnd, 420, 90);
    const E = mgr.W.Equip;
    this.C = C; this.tab = 0;
    this.closePinned = true; this.closeBtn.x = 175 - 17;
    this.petOpen = false; this.petSel = 0;
    this.petShow = this.button(E.BtPetEquipShow, 175 - 60, 283, () => this.togglePet());
    this.petHide = this.button(E.BtPetEquipHide, 175 - 60, 283, () => this.togglePet());
    this.petTabs = [E.BtPet1, E.BtPet2, E.BtPet3].map((n, k) => this.button(n, PET_X + 13 + 15 + k * 33, 148 + 13, () => { this.petSel = k; }));
    this.togglePet(false);
    if (C) { this.petShow.visible = false; this.closeBtn.x = this.w - 17; }
  }
  frames() { return [...super.frames(), this.mgr.W.Equip.pet, ...(this.C ? allCanvases(this.C.equip).concat(allCanvases(this.C.cash), allCanvases(this.C['tab:mainTab'])) : [])]; }
  /** Every cell now showing: [slot, x, y, size]. */
  cellList() {
    if (!this.C) return Object.entries(EQUIP_CELLS).map(([s, [c, r]]) => [Number(s), 5 + c * 33, 35 + r * 33, 33]);
    const [ox, oy] = [this.C['vector:childwnd_lt'][0], this.C['vector:childwnd_lt'][1]];
    const panel = this.tab === 1 ? this.C.cash : this.C.equip, names = this.tab === 1 ? CLASSIC_CASH : CLASSIC_EQUIP;
    if (this.tab > 1) return [];
    return Object.entries(names).filter(([n]) => panel.slots[n]).map(([n, s]) => [s, ox + panel.slots[n][0], oy + panel.slots[n][1], 32]);
  }
  cellAt(lx, ly) { return this.cellList().find(([, x, y, z]) => lx >= x && lx < x + z && ly >= y && ly < y + z)?.[0] || 0; }
  /** The tab strip's rects, left to right. */
  tabRects() {
    const lt = this.C['tab:mainTab'].lt; let x = lt[0];
    return CLASSIC_TABS.map((w) => { const r = [x, lt[1], w, 18]; x += w; return r; });
  }
  togglePet(open = !this.petOpen) {
    this.petOpen = open;
    this.w = open ? PET_X + 177 : 175;
    this.petShow.visible = !open; this.petHide.visible = open;
  }
  /** The pet panel's cells for the chosen pet: [slot or potion kind, column, row]. */
  petCells() {
    const S = this.g.petSlots(this.petSel);
    return Object.entries(PET_CELL).map(([k, [c, r]]) => [k === 'pouchHp' ? -124 : k === 'pouchMp' ? -125 : k === 'potionHp' ? 'hp' : k === 'potionMp' ? 'mp' : S[k], c, r]);
  }
  slotAt(lx, ly) {
    if (this.petOpen && lx >= PET_X) {
      const c = Math.floor((lx - PET_X - 13) / 33), r = Math.floor((ly - 12) / 33);
      return this.petCells().find(([, cc, rr]) => cc === c && rr === r)?.[0] || 0;
    }
    const cell = this.cellAt(lx, ly);
    return this.C && this.tab === 1 ? cell : this.shown(cell);
  }
  /** A cell shows (and drags, takes off...) the cash item worn over its slot, 100 below it, when there is one. */
  shown(slot) {
    if (this.C) return slot;   // Classic keeps cash items on their own (Deco) tab
    const cash = slot - 100;
    return slot && slot !== -14 && slot > -100 && this.g.inventory?.equipped?.[cash] ? cash : slot;
  }
  body(ctx) {
    const eq = this.g.inventory?.equipped || {}, m = this.mgr;
    const cells = this.cellList().map(([s, x, y]) => [s, x, y]);
    if (this.C) {
      const rects = this.tabRects(), T = this.C['tab:mainTab'];
      rects.forEach(([x, y], i) => { const n = (i === this.tab ? T.selected : T.normal)[i], im = m.image(n); if (im) ctx.drawImage(im, x, i === this.tab ? y - 1 : y); });
      const bg = m.image(this.tab === 1 ? this.C.cash.backgrnd : this.C.equip.backgrnd), lt = this.C['vector:childwnd_lt'];
      if (bg && this.tab < 2) ctx.drawImage(bg, lt[0], lt[1]);
    }
    const pets = this.g.myPets().length;
    this.petTabs.forEach((b, k) => { b.visible = this.petOpen; b.enabled = k < Math.max(1, pets); b.forceState = k === this.petSel ? 'pressed' : null; });
    if (this.petOpen) {
      const panel = m.image(m.W.Equip.pet);
      if (panel) ctx.drawImage(panel, PET_X, 0);
      cells.push(...this.petCells().map(([s, c, r]) => [s, PET_X + 13 + c * 33, 12 + r * 33]));
    }
    for (const [cell, x, y] of cells) {
      if (cell === 'hp' || cell === 'mp') {
        // without the lead pet wearing its pouch the cell is red, and a potion set in it is let go (with no pet here
        // yet, as just after a map change, it is only red: the pets come back a moment later)
        const pouch = this.g.petPouch(cell);
        if (pouch !== false) { const id = this.g.petPotions?.[cell]; if (id) m.drawIcon(ctx, m.icon(id), x, y); continue; }   // (null: still being read)
        ctx.fillStyle = 'rgba(255,0,0,0.25)'; ctx.fillRect(x, y, 32, 32);
        if (pouch === false && this.g.myPets()[0]) this.g.clearPetPotion(cell);
        continue;
      }
      const slot = this.C && this.tab === 1 ? Number(cell) : this.shown(Number(cell)), it = eq[slot];
      if (!it || (m.carry?.tab === 'equip' && m.carry.slot === slot)) continue;
      m.drawIcon(ctx, m.icon(it.id), x, y, it.id);
      m.drawLockMark(ctx, it, x, y);
    }
    // cells that can't be used now are tinted red, and so is a worn item whose requirements you no longer meet
    ctx.fillStyle = 'rgba(255,0,0,0.25)';
    const list = this.cellList();
    for (const cell of this.unusable(eq)) { const c = list.find(([s]) => s === cell); if (c) ctx.fillRect(c[1], c[2], 32, 32); }
    for (const [cell, x, y] of list) {
      const it = eq[this.C && this.tab === 1 ? cell : this.shown(cell)];
      if (it && this.g.canEquip?.(it.id) === false) ctx.fillRect(x, y, 32, 32);
    }
  }
  /**
   * The shield cell under a two-handed weapon (14xxxxx) with no shield, the pants cell under an overall (the cash one
   * over it first) with no pants, and the taming mob cells without the job's Monster Rider skill.
   */
  unusable(eq) {
    const out = [], job = this.g.stats?.job || 0;
    if (eq[-11] && Math.floor(eq[-11].id / 100000) === 14 && !eq[-10]) out.push(-10);
    const top = eq[-105] || eq[-5], bottom = eq[-106] || eq[-6];
    if (top && Math.floor(top.id / 10000) === 105 && !bottom) out.push(-6);
    const group = Math.floor(job / 100) === 22 || job === 2001 ? 2001 : Math.floor(job / 1000) * 1000;
    if (!(this.g.skills?.level(group * 10000 + 1004) > 0)) out.push(-18, -19, -20);
    return out;
  }
  down(lx, ly) {
    if (this.C) {
      const i = this.tabRects().findIndex(([x, y, w, h]) => lx >= x && lx < x + w && ly >= y && ly < y + h + 1);
      if (i >= 0) { if (i < 2) { this.tab = i; sfx.play('UI/BtMouseClick'); } return; }
    }
    const slot = this.slotAt(lx, ly), it = typeof slot === 'number' && slot && this.g.inventory?.equipped?.[slot];
    if (it) this.mgr.startCarry({ kind: 'item', tab: 'equip', slot, id: it.id }, this.mgr.icon(it.id));
  }
  /**
   * Double-click: taken off into the first free equip slot (not when dead; the 1902040-1902042 mounts never), with
   * the put-down sound.
   */
  dblclick(lx, ly) {
    const slot = this.slotAt(lx, ly), it = typeof slot === 'number' && slot && this.g.inventory?.equipped?.[slot];
    if (!it || !this.g.handsFree(false)) return;
    if (slot === -18 && it.id >= 1902040 && it.id <= 1902042) return;
    sfx.play('UI/DragEnd');
    this.g.unequip(slot);
  }
  /** Something you wear dragged onto the field: dropped as the inventory's are (see Game.dropItem). */
  dropOutside(c) { if (c.kind === 'item' && c.tab === 'equip' && typeof c.slot === 'number') this.g.dropItem(1, c.slot); }
  drop(lx, ly, c) {
    if (c.kind !== 'item') return;
    const slot = this.slotAt(lx, ly);
    if ((slot === 'hp' || slot === 'mp') && c.tab === 2) { this.g.setPetPotion(slot, c.id); return; }
    if (c.tab === 2 && isScroll(c.id)) { if (typeof slot === 'number' && slot) this.g.useScroll(c.slot, slot); return; }   // a scroll onto what you wear
    if (c.tab === 5 && Math.floor(c.id / 10000) === 550) { if (typeof slot === 'number' && slot < 0) this.g.useSandglass(c.slot, c.id, slot); return; }   // a Magical Sandglass onto what you wear
    if (c.tab === 5 && c.id === 5060000) { if (typeof slot === 'number' && slot < 0) this.g.useItemTag(c.slot, slot); return; }   // an Item Tag onto what you wear
    if (c.tab !== 1) return;
    const it = this.g.inventory[1][c.slot], cat = Math.floor((it?.id || 0) / 10000);
    if (this.petOpen && lx >= PET_X) { if (it && typeof slot === 'number' && slot) this.g.equipPetCell(c.slot, it, slot, this.petSel); return; }
    if (cat >= 180 && cat <= 183) return;   // pet equipment goes in none of your own cells
    // a ring dropped on one of the ring cells goes into that one
    const cell = this.cellAt(lx, ly);
    if (it && cat === 111 && [-12, -13, -15, -16].includes(cell)) this.g.equipRing(c.slot, it, cell);
    else this.g.useInventoryItem(1, c.slot, it);
  }
  tooltip(lx, ly) {
    const slot = this.slotAt(lx, ly);
    if (slot === 'hp' || slot === 'mp') { const id = this.g.petPotions?.[slot]; return id ? { item: { id } } : null; }
    const it = slot && this.g.inventory?.equipped?.[slot];
    return it ? { item: it } : null;
  }
}
