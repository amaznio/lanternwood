import { sfx } from '../../data/audio.js';
import { TextField, uiText } from '../kit/wzui.js';
import { Win, allCanvases, cutText } from '../kit/win.js';
import { UI_W, UI_H } from '../../render/view.js';

/**
 * The Classic crafting journal (UI/Crafting.img, 545x409): one tab per craft, the level bar of the craft, the recipes of
 * that station on the left and, for the one picked, what it makes, what it takes and the optional additive. CRAFT_OPEN
 * brings it up on a station's tab with the level and exp of all six crafts; CRAFT_ITEM asks for a number of crafts
 * (the additive widens each stat's roll from -2..+2 to -5..+5); CRAFT_RESULT says how it went.
 */
const NEAR_X = 150, NEAR_Y = 100;   // how close "at the station" is, in px
const STATIONS = ['Smithing', 'Weaponcrafting', 'Tailoring', 'Woodcrafting', 'Leatherworking', 'Arcforge'];
const ICONS = ['smithing', 'weaponcrafting', 'tailoring', 'woodcrafting', 'leatherworking', 'arcforge'];
const MAX_LEVEL = 9, MAX_COUNT = 99;
/** Total exp at which each crafting level is reached (index = level). */
const TOTAL_EXP = [0, 0, 50, 216, 535, 1056, 1842, 2980, 4582, 6796];
const charLevelFor = (lv) => Math.max(10, 5 * lv);
const TAB = { x: 9, y: 23, w: 88 };
const LIST = { x: 9, y: 124, w: 160, rowH: 35, margin: 4, rows: 7, scrollX: 173, scrollH: 269 };
const GRID = { x: 205, y: 260, cols: 2, colW: 170, rowH: 38, w: 160 };
const BAR = { x: 107, y: 60, w: 422, h: 14 };
const ADDITIVE_BOX = [368, 178], ADDITIVE_ICON = [371, 197], CRAFTABLE_BOX = [210, 382];
const SEARCH = { x: 411, y: 88, w: 120, h: 17 };
const COUNT_BOX = [358, 380, 391, 394];
const NAVY = '#29517a';
const TEXT_DY = 3;   // the entries' text sits a little under ItemEntry's posName / posValue in the real client
const RESULTS = {
  1: 'You need to be at the crafting station of this craft.', 2: 'That recipe does not exist.', 3: 'Your crafting level is too low for that recipe.',
  4: 'You do not have the materials for that.', 5: 'You do not have enough mesos.', 6: "You don't have enough room in your inventory.",
  7: 'You are still crafting.', 8: 'That recipe is still cooling down.',
};
const inBox = (x, y, w, h, px, py) => px >= x && px < x + w && py >= y && py < y + h;

export class CraftingWin extends Win {
  constructor(mgr, recipes, d) {
    const C = mgr.craftUi;
    super(mgr, C.backgrnd, (UI_W - 545) >> 1, Math.max(0, (UI_H - 409) >> 1));
    this.C = C; this.recipes = recipes; this.levels = d.levels; this.exps = d.exps;
    this.station = d.station; this.first = 0; this.selected = null;
    this.additive = false; this.craftable = false; this.count = 1; this.job = null;
    this.tabListed = true;
    this.craftBtn = this.button(C['button:craft'], 0, 0, () => this.craft(this.count));
    this.cancelBtn = this.button(C['button:cancel'], 0, 0, () => this.cancel());
    this.cancelBtn.visible = false;
    // the station you stand at: walking off it (or leaving the map) closes the journal
    this.spot = { x: d.x, y: d.y, map: mgr.game.map };
    this.allBtn = this.button(C['button:craftAll'], 0, 0, () => this.craft(this.maxCount()));
    this.plusBtn = this.button(C['button:plus'], 0, 0, () => { this.count = Math.min(MAX_COUNT, this.count + 1); });
    this.minusBtn = this.button(C['button:minus'], 0, 0, () => { this.count = Math.max(1, this.count - 1); });
    // the search box sits over the canvas like the dialogs' text fields
    this.field = new TextField(mgr.game.statusBar.layer, 0, 0, SEARCH.w, SEARCH.h, { max: 20, color: '#000' });
    this.field.el.placeholder = 'Search recipes';
    this.field.el.addEventListener('keydown', (e) => e.stopPropagation());
    this.field.el.addEventListener('input', () => { this.first = 0; });
    this.fill();
  }
  frames() {
    const C = this.C, tabs = [...allCanvases(C['tab:category'])];
    return [...super.frames(), ...tabs, ...allCanvases(C.ItemEntry), ...allCanvases(C['check:additive']), ...allCanvases(C.Icon), ...allCanvases(C['gaugeBar:skill'])];
  }
  onClose() { this.cancel(); this.field.remove(); if (this.g.craftWin === this) this.g.craftWin = null; }

  // ---------------------------------------------------------------- what is listed
  level(st = this.station) { return this.levels[st] || 0; }
  /** The station's recipes that pass the search and Craftable, lowest level first. */
  fill() {
    const q = this.field.value.trim().toLowerCase();
    this.list = this.recipes[this.station].filter((r) => {
      if (q && !(this.mgr.itemName(r.result) || '').toLowerCase().includes(q)) return false;
      return !this.craftable || this.canCraft(r, 1);
    });
    if (!this.list.includes(this.selected)) this.selected = this.list.find((r) => r.level <= this.level()) || this.list[0] || null;
    this.first = Math.max(0, Math.min(this.first, this.list.length - LIST.rows));
    this.lastKey = this.key(); this.lastFillAt = performance.now();
  }
  key() { return `${this.station}|${this.field.value}|${this.craftable}|${this.mgr.namesVersion}|${this.g.meso}`; }
  selectTab(i) {
    if (i === this.station || i < 0 || i > 5) return;
    this.station = i; this.first = 0; this.selected = null; this.count = 1; this.additive = false; this.fill();
  }
  have(id) { return this.g.itemCount(id) || 0; }
  /** The most crafts of r the materials, mesos and (when ticked) additive allow. */
  maxFor(r) {
    let n = MAX_COUNT;
    for (const p of r.ingredients) n = Math.min(n, Math.floor(this.have(p.item) / p.count));
    if (r.meso) n = Math.min(n, Math.floor((this.g.meso || 0) / r.meso));
    if (this.additive && r.additive) n = Math.min(n, Math.floor(this.have(r.additive) / Math.max(1, r.additiveCount)));
    return Math.max(0, n);
  }
  maxCount() { return this.selected ? this.maxFor(this.selected) : 0; }
  canCraft(r, n) { return r.level <= this.level(r.station) && this.maxFor(r) >= n; }

  // ---------------------------------------------------------------- crafting
  busy() { return !!this.job; }
  /** Close enough to the station: within NEAR_X px across and NEAR_Y px up or down of the station's NPC (the server holds the same limits). */
  nearStation() {
    const me = this.g.player, sp = this.spot;
    return this.g.map === sp.map && Math.abs(me.x - sp.x) <= NEAR_X && Math.abs(me.y - sp.y) <= NEAR_Y;
  }
  craft(n) {
    const r = this.selected;
    if (!r || this.busy()) return;
    if (r.level > this.level()) { this.mgr.notice(RESULTS[3]); return; }
    if (n < 1) { this.mgr.notice(RESULTS[4]); return; }
    if (!this.nearStation()) { this.mgr.notice(RESULTS[1]); return; }
    if (!this.g.player.fh) { this.mgr.notice('You need to be standing to craft.'); return; }
    // the character works at the station for the whole time, and the craft goes to the server at the end of it
    const start = performance.now();
    this.job = { r, n, additive: this.additive && !!r.additive, start, until: start + n * r.processMs };
    this.g.crafting = { start, until: this.job.until, cancelled: false };
    this.jobPose = this.g.crafting;
  }
  cancel() { this.job = null; this.g.crafting = null; }
  /** CRAFT_RESULT: a refusal is said in a box; a success moves the level bar. */
  result(d) {
    if (d.code !== 0) { this.mgr.notice(RESULTS[d.code] || 'The craft failed.'); return; }
    const st = Math.floor(d.recipeId / 100000);
    this.levels[st] = d.level; this.exps[st] = d.exp;
    this.fill();
  }
  setAll(d) {
    this.spot = { x: d.x, y: d.y, map: this.g.map };   // opened again at another station: that one is where you work now
    this.levels = d.levels; this.exps = d.exps; this.selectTab(d.station); this.fill();
  }

  tick() {
    const me = this.g.player, sp = this.spot;
    // on another map the journal shuts; away from the station it stays up, but nothing can be crafted from it
    if (this.g.map !== sp.map) { this.cancel(); this.mgr.close(this); return; }
    const near = this.nearStation();
    if (this.job && !near) this.cancel();
    if (this.job) {
      if (performance.now() >= this.job.until && !this.jobPose.cancelled) {
        const j = this.job;
        this.job = null; this.g.crafting = null;
        this.g.net?.craftItem(j.r.id, j.n, j.additive);
      } else if (this.jobPose.cancelled || this.g.crafting !== this.jobPose) { this.job = null; this.g.crafting = null; }   // walked, jumped or cancelled
    }
    const busy = this.busy();
    this.craftBtn.visible = !busy; this.cancelBtn.visible = busy;
    this.craftBtn.enabled = near && !busy && !!this.selected && this.selected.level <= this.level() && this.maxCount() >= 1;
    this.allBtn.enabled = this.craftBtn.enabled;
    this.plusBtn.enabled = this.minusBtn.enabled = !busy;
    if (this.selected) this.count = Math.max(1, Math.min(this.count, Math.max(1, this.maxCount())));
    // Craftable follows what you hold, which the window can't hear about: look again twice a second
    if (this.key() !== this.lastKey || (this.craftable && performance.now() - this.lastFillAt > 500)) this.fill();
  }

  // ---------------------------------------------------------------- input
  down(lx, ly) {
    if (inBox(TAB.x, TAB.y, TAB.w * 6, 22, lx, ly)) { this.selectTab(Math.floor((lx - TAB.x) / TAB.w)); return; }
    const first = this.scrollClick(lx, ly, LIST.scrollX, LIST.y, LIST.scrollH, this.first, this.list.length, LIST.rows, this.mgr.B.VScr4);
    if (first !== null) { this.first = first; return; }
    if (inBox(LIST.x, LIST.y, LIST.w, LIST.rows * (LIST.rowH + LIST.margin), lx, ly)) {
      const k = Math.floor((ly - LIST.y) / (LIST.rowH + LIST.margin)), r = this.list[this.first + k];
      if (r && (ly - LIST.y) - k * (LIST.rowH + LIST.margin) < LIST.rowH && !this.busy()) { this.selected = r; this.count = 1; this.additive = false; sfx.play('UI/BtMouseClick'); }
      return;
    }
    if (inBox(ADDITIVE_BOX[0], ADDITIVE_BOX[1], 14, 14, lx, ly) && this.selected?.additive && !this.busy()) { this.additive = !this.additive; return; }
    if (inBox(CRAFTABLE_BOX[0], CRAFTABLE_BOX[1], 80, 14, lx, ly)) { this.craftable = !this.craftable; this.first = 0; this.fill(); }
  }
  wheel(dy) { this.first = Math.max(0, Math.min(Math.max(0, this.list.length - LIST.rows), this.first + dy)); }

  // ---------------------------------------------------------------- drawing
  icon(id) { return this.mgr.image(this.mgr.icon(id)); }
  centred(ctx, img, x, y, size = 32) { if (img) ctx.drawImage(img, x + ((size - img.width) >> 1), y + ((size - img.height) >> 1)); }
  /** One ItemEntry cell: the art for its state, the item's icon, its name and a second line. */
  entry(ctx, x, y, state, id, name, value, valueColor = NAVY) {
    const E = this.C.ItemEntry, img = this.mgr.image(E[state]);
    if (img) ctx.drawImage(img, x, y);
    if (!id) return;
    ctx.save();
    if (state === 'disabled') ctx.globalAlpha = 0.55;
    this.centred(ctx, this.icon(id), x + E.posIcon[0], y + E.posIcon[1]);
    ctx.restore();
    ctx.font = '12px Arial';
    uiText(ctx, cutText(ctx, name || '', 112), x + E.posName[0], y + E.posName[1] + TEXT_DY, { color: '#000', size: 12 });
    if (value !== undefined) uiText(ctx, value, x + E.posValue[0], y + E.posValue[1] + TEXT_DY, { color: valueColor, size: 12 });
  }
  body(ctx) {
    const C = this.C, m = this.mgr, im = (n) => m.image(n);
    // tabs
    for (let i = 0; i < 6; i++) {
      const on = i === this.station, t = im(C['tab:category'][on ? 'selected' : 'normal'][i]);
      if (t) ctx.drawImage(t, TAB.x + TAB.w * i, on ? 24 : 25);
    }
    // the craft's level and exp
    const lv = this.level(), exp = this.exps[this.station] || 0;
    const icon = im(C.Icon[ICONS[this.station]]);
    if (icon) ctx.drawImage(icon, 19, 58);
    uiText(ctx, `LEVEL ${lv}`, 47, 61, { color: NAVY, size: 13, bold: true });
    const pct = lv >= MAX_LEVEL ? 1 : lv < 1 ? 0 : Math.max(0, Math.min(1, (exp - TOTAL_EXP[lv]) / (TOTAL_EXP[lv + 1] - TOTAL_EXP[lv])));
    if (pct > 0) {
      const g = ctx.createLinearGradient(0, BAR.y, 0, BAR.y + BAR.h);
      g.addColorStop(0, '#fbd04a'); g.addColorStop(1, '#e8a317');
      ctx.fillStyle = g; ctx.fillRect(BAR.x + 2, BAR.y + 2, Math.round((BAR.w - 4) * pct), BAR.h - 4);
    }
    uiText(ctx, `${(pct * 100).toFixed(2)}%`, BAR.x + BAR.w / 2, BAR.y + 1, { color: '#fff', size: 11, bold: true, align: 'center' });
    const next = lv + 1, need = charLevelFor(next);
    const msg = lv < 1 ? 'You have not learned this craft yet.' : lv >= MAX_LEVEL ? `Reach level ${charLevelFor(10)} to reach crafting level 10.`
      : (this.g.stats?.level || 0) < need ? `Reach level ${need} to reach crafting level ${next}.` : `Craft items to reach crafting level ${next}.`;
    uiText(ctx, msg, 15, 90, { color: NAVY, size: 13, bold: true });

    // the recipes
    for (let k = 0; k < LIST.rows; k++) {
      const r = this.list[this.first + k], y = LIST.y + k * (LIST.rowH + LIST.margin);
      if (!r) { const e = im(C.ItemEntry.empty); if (e) ctx.drawImage(e, LIST.x, y); continue; }
      const state = r === this.selected ? 'selected' : r.level <= this.level() ? 'enabled' : 'disabled';
      this.entry(ctx, LIST.x, y, state, r.result, m.itemName(r.result), `LEVEL ${r.level}`);
    }
    this.scrollbar(ctx, LIST.scrollX, LIST.y, LIST.scrollH, this.first, this.list.length, LIST.rows, m.B.VScr4);

    // Craftable and the search box
    const chk = (on, x, y, off) => { const c = im(C['check:additive'][on ? (off ? 'checked_disabled' : 'checked') : (off ? 'unchecked_disabled' : 'unchecked')]); if (c) ctx.drawImage(c, x, y); };
    chk(this.craftable, CRAFTABLE_BOX[0], CRAFTABLE_BOX[1]);
    uiText(ctx, 'Craftable', CRAFTABLE_BOX[0] + 17, CRAFTABLE_BOX[1], { color: '#000', size: 12 });
    ctx.fillStyle = '#fff'; ctx.fillRect(SEARCH.x, SEARCH.y, SEARCH.w, SEARCH.h);
    ctx.strokeStyle = '#999'; ctx.strokeRect(SEARCH.x + 0.5, SEARCH.y + 0.5, SEARCH.w - 1, SEARCH.h - 1);
    this.field.rect.x = this.x + SEARCH.x; this.field.rect.y = this.y + SEARCH.y;
    this.field.layout({ left: 0, top: 0 }, this.g.canvas.clientWidth / UI_W);

    const r = this.selected;
    if (!r) return;
    // what it makes
    this.centred(ctx, this.icon(r.result), 218, 132);
    uiText(ctx, m.itemName(r.result) || '', 268, 131, { color: '#fff', size: 16, bold: true });
    uiText(ctx, `Craft ${r.count} ${m.itemName(r.result) || ''}`, 268, 152, { color: '#e8f0ff', size: 13 });
    // the station it needs, and the additive
    uiText(ctx, `${STATIONS[r.station]} Station`, 207, 212, { color: '#000', size: 13 });
    chk(this.additive, ADDITIVE_BOX[0], ADDITIVE_BOX[1], !r.additive);
    if (r.additive) {
      this.centred(ctx, this.icon(r.additive), ADDITIVE_ICON[0], ADDITIVE_ICON[1]);
      uiText(ctx, cutText(ctx, m.itemName(r.additive) || '', 130), 410, 202, { color: '#000', size: 11 });
      uiText(ctx, `${this.have(r.additive)}/${r.additiveCount * this.count}`, 410, 217, { color: this.have(r.additive) >= r.additiveCount * this.count ? NAVY : '#c0392b', size: 11 });
    }
    // what it takes: up to 6 materials in two columns, the mesos after them
    const cells = r.ingredients.map((p) => ({ id: p.item, need: p.count * this.count }));
    for (let i = 0; i < 6; i++) {
      const x = GRID.x + (i % GRID.cols) * GRID.colW, y = GRID.y + Math.floor(i / GRID.cols) * GRID.rowH, c = cells[i];
      if (!c) { if (i === cells.length && r.meso) this.mesoCell(ctx, x, y, r.meso * this.count); else this.entry(ctx, x, y, 'empty'); continue; }
      const have = this.have(c.id), ok = have >= c.need;
      this.entry(ctx, x, y, ok ? 'enabled' : 'disabled', c.id, m.itemName(c.id), `${have}/${c.need}`, ok ? NAVY : '#c0392b');
    }
    // the count and the progress of a craft in hand
    uiText(ctx, String(this.count), (COUNT_BOX[0] + COUNT_BOX[2]) / 2, COUNT_BOX[1] + 1, { color: '#000', size: 12, align: 'center' });
  }
  mesoCell(ctx, x, y, need) {
    const img = this.mgr.image(this.C.Icon.meso), have = this.g.meso || 0, ok = have >= need;
    const e = this.mgr.image(this.C.ItemEntry[ok ? 'enabled' : 'disabled']);
    if (e) ctx.drawImage(e, x, y);
    if (img) ctx.drawImage(img, x + 4, y + 5);
    uiText(ctx, 'Meso', x + 42, y + 3 + TEXT_DY, { color: '#000', size: 12 });
    uiText(ctx, `${have.toLocaleString('en-US')}/${need.toLocaleString('en-US')}`, x + 42, y + 19 + TEXT_DY, { color: ok ? NAVY : '#c0392b', size: 12 });
  }
  tooltip(lx, ly) {
    const r = this.selected;
    if (!r) return null;
    if (inBox(218, 132, 32, 32, lx, ly)) return { item: { id: r.result } };
    if (r.additive && inBox(ADDITIVE_ICON[0], ADDITIVE_ICON[1], 32, 32, lx, ly)) return { item: { id: r.additive } };
    for (let i = 0; i < r.ingredients.length; i++) {
      if (inBox(GRID.x + (i % GRID.cols) * GRID.colW, GRID.y + Math.floor(i / GRID.cols) * GRID.rowH, 36, 36, lx, ly)) return { item: { id: r.ingredients[i].item } };
    }
    for (let k = 0; k < LIST.rows; k++) {
      const row = this.list[this.first + k];
      if (row && inBox(LIST.x, LIST.y + k * (LIST.rowH + LIST.margin), 36, 36, lx, ly)) return { item: { id: row.result } };
    }
    return null;
  }
}

/** Etc/CraftRecipe.img as one list per station: station / level / index keys become the recipe id the server uses. */
export function parseRecipes(raw) {
  const out = Array.from({ length: 6 }, () => []);
  for (let st = 0; st < 6; st++) {
    for (const [lv, rows] of Object.entries(raw?.[st] || {})) {
      if (lv.startsWith('_') || typeof rows !== 'object') continue;
      for (const [idx, x] of Object.entries(rows)) {
        if (idx.startsWith('_') || !x?.Results) continue;
        out[st].push({
          id: st * 100000 + Number(lv) * 1000 + Number(idx), station: st,
          level: Number(x.Conditions?.SkillCheck?.reqSkillLevel ?? lv), meso: Number(x.Meso) || 0, processMs: Number(x.ProcessTimeMS) || 1000,
          ingredients: Object.keys(x.Ingredients || {}).filter((k) => !k.startsWith('_')).map((k) => ({ item: x.Ingredients[k].item, count: x.Ingredients[k].count })),
          result: x.Results.item, count: x.Results.count || 1,
          additive: Number(x.AdditiveItemID) || 0, additiveCount: Number(x.AdditiveCount) || 1,
        });
      }
    }
    out[st].sort((a, b) => a.level - b.level || a.id - b.id);
  }
  return out;
}

/** CRAFT_OPEN: the journal comes up on the station's tab (or is already up and moves there). */
export async function openCrafting(game, d) {
  const wm = game.windows;
  if (!wm) return;
  if (game.craftWin && wm.order.includes(game.craftWin)) { game.craftWin.setAll(d); wm.raise(game.craftWin); return; }
  if (game.craftOpening) return;
  game.craftOpening = true;
  try {
    const a = game.assets;
    const [ui, raw] = await Promise.all([wm.craftUi || a.json('UI/Crafting.img'), game.craftRecipes ? null : a.json('Etc/CraftRecipe.img')]);
    wm.craftUi = ui;
    if (raw) game.craftRecipes = parseRecipes(raw);
    const w = new CraftingWin(wm, game.craftRecipes, d);
    await a.preload(w.frames());
    game.craftWin = wm.show(w, 'UI/MenuUp');
  } finally { game.craftOpening = false; }
}

/** CRAFT_RESULT: to the journal, if it is still open. */
export function craftOutcome(game, d) {
  const w = game.craftWin;
  if (w && game.windows.order.includes(w)) w.result(d);
}
