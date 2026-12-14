/**
 * On-screen touch controls over the game: a movement stick and the buttons of the touch layout, each showing what
 * it is bound to. They are drawn like the client's own panels (translucent navy with a white ring) and hold the
 * arrow directions and `touch:<id>` codes, which Game resolves through the touch layout. Several fingers at once
 * work (walk while attacking).
 */
import { touchShown, bindingLabel, saveControls, defaultTouch, isFunctionBinding, TOUCH_MAX_BUTTONS } from '../../input/controls.js';
import { UI_W } from '../../render/view.js';

const BUTTON = 58, STICK = 120, KNOB = 50;   // sizes in interface pixels (System Option UI SIZE), before the layout's size setting

export class TouchControls {
  constructor(game, root) {
    this.g = game;
    this.el = document.createElement('div');
    this.el.className = 'touch-controls';
    Object.assign(this.el.style, { position: 'absolute', inset: '0', pointerEvents: 'none', zIndex: '5' });
    root.append(this.el);
    this.held = new Map();   // pointerId -> codes it holds
    this.stick = null;       // { pointerId, el, knob }
    this.ends = new Map();   // pointerId -> what lets go of its control
    // a finger lifted anywhere lets go of its control, even when the control didn't see it (the capture failed or
    // was taken away, or the controls were rebuilt under it)
    const end = (e) => this.ends.get(e.pointerId)?.(e);
    for (const t of ['pointerup', 'pointercancel']) addEventListener(t, end, true);
    // no finger left on the screen, or the game put away (another app, the screen locked): nothing is held
    for (const t of ['touchend', 'touchcancel']) addEventListener(t, (e) => { if (!e.touches.length && this.ends.size) this.release(); }, true);
    document.addEventListener('visibilitychange', () => { if (document.hidden) this.release(); });
    addEventListener('blur', () => this.release());
    new ResizeObserver(() => this.render()).observe(this.g.canvas);
    this.timer = setInterval(() => this.refreshIcons(), 1000);   // skill and item icons that load late
    this.render();
  }

  get layout() { return this.g.controls.touch; }
  get scale() { return (this.g.canvas.clientWidth || UI_W) / UI_W; }

  /** Rebuild every control from the layout. */
  render() {
    const t = this.layout, edit = this.editing;
    this.el.replaceChildren();
    this.release();
    const shown = touchShown(t) && !this.g.inCashShop;   // (nothing to move or hit in the Cash Shop)
    this.el.style.display = shown ? '' : 'none';
    if (!shown) return;
    this.pills();
    if (this.hidden && !edit) return;   // HIDE: only the pills stay
    const s = this.scale * (t.size || 1);
    // the stick
    const ss = s * (t.stick.s || 1);
    const base = this.disc(t.stick.x, t.stick.y, STICK * ss, t.opacity);
    const knob = document.createElement('div');
    Object.assign(knob.style, {
      position: 'absolute', left: '50%', top: '50%', width: `${KNOB * ss}px`, height: `${KNOB * ss}px`, marginLeft: `${-KNOB * ss / 2}px`,
      marginTop: `${-KNOB * ss / 2}px`, borderRadius: '50%', background: 'rgba(255,255,255,0.85)', boxShadow: '0 0 0 2px rgba(0,0,64,0.63)', pointerEvents: 'none',
    });
    base.append(knob);
    if (edit) this.editable(base, t.stick, 'stick', STICK * ss);
    else base.addEventListener('pointerdown', (e) => this.stickDown(e, base, knob));
    this.el.append(base);
    // the buttons
    for (const b of t.buttons) {
      const d = BUTTON * s * (b.s || 1);
      const el = this.disc(b.x, b.y, d, t.opacity);
      el.dataset.id = b.id;
      const img = document.createElement('img');
      Object.assign(img.style, { width: `${d * 0.55}px`, height: `${d * 0.55}px`, objectFit: 'contain', imageRendering: 'pixelated', pointerEvents: 'none' });
      img.alt = '';
      el.append(img);
      const word = document.createElement('b');   // a function's name, in place of its key-setting icon
      // centred in the circle, small enough that two short lines fit inside it
      Object.assign(word.style, {
        position: 'absolute', left: '50%', top: '50%', transform: 'translate(-50%, -50%)', width: '78%',
        font: `bold ${Math.max(7, 8.5 * s * Math.min(1, b.s || 1))}px Arial, sans-serif`, color: '#fff', textAlign: 'center', lineHeight: '1.1',
        textShadow: '0 0 2px #000, 0 0 2px #000', pointerEvents: 'none', overflowWrap: 'anywhere',
      });
      el.append(word);
      const count = document.createElement('span');
      Object.assign(count.style, {
        position: 'absolute', right: `${d * 0.1}px`, bottom: `${d * 0.06}px`, font: `bold ${Math.max(9, 11 * s)}px Arial, sans-serif`,
        color: '#fff', textShadow: '0 0 2px #000, 0 0 2px #000', pointerEvents: 'none',
      });
      el.append(count);
      if (edit) this.editable(el, b, b.id, d);
      else el.addEventListener('pointerdown', (e) => this.buttonDown(e, el, `touch:${b.id}`));
      this.el.append(el);
    }
    if (edit) this.bar();
    this.refreshIcons();
  }

  // ---------------------------------------------------------------- EDIT / HIDE
  /** The EDIT and HIDE pills on the left edge (HIDE: just a SHOW pill is left). */
  pills() {
    if (this.editing || this.suspended) return;
    const box = document.createElement('div');
    Object.assign(box.style, { position: 'absolute', left: 'calc(max(env(safe-area-inset-left, 0px), 44px) + 6px)', top: '40%', display: 'flex', flexDirection: 'column', gap: '8px', pointerEvents: 'none' });
    if (!this.hidden) box.append(this.pill('EDIT', () => this.edit(true)));
    box.append(this.pill(this.hidden ? 'SHOW' : 'HIDE', () => { this.hidden = !this.hidden; this.render(); }));
    this.el.append(box);
  }
  pill(text, fn, strong = false) {
    const b = document.createElement('button');
    b.textContent = text;
    Object.assign(b.style, {
      pointerEvents: 'auto', touchAction: 'none', padding: '5px 14px', borderRadius: '16px', cursor: 'pointer', font: '800 11px Arial, sans-serif', letterSpacing: '0.4px',
      color: strong ? '#2a1c00' : '#fff', background: strong ? '#ffd21e' : 'rgba(10,14,30,0.72)', border: strong ? '0' : '2px solid #ffd21e', userSelect: 'none', webkitUserSelect: 'none',
    });
    b.addEventListener('pointerdown', (e) => e.stopPropagation());
    b.addEventListener('click', (e) => { e.stopPropagation(); fn(); });
    return b;
  }

  /** Edit mode on or off: every control gets a dashed ring and can be dragged and sized; a bar says how. */
  edit(on) {
    if (on === !!this.editing) return;
    this.editing = on; this.picked = null;
    if (on) { this.before = JSON.stringify(this.layout); this.g.mobileHud?.sheets?.close(); this.hidden = false; }
    else saveControls(this.g.controls);
    this.render();
  }
  /** The bar over the screen: what to do, then RESET / DONE, and (a control picked) its size, and Add / Remove. */
  bar() {
    const t = this.layout, bar = document.createElement('div');
    Object.assign(bar.style, {
      position: 'absolute', left: '50%', top: '6px', transform: 'translateX(-50%)', maxWidth: '62%', display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'center',
      gap: '6px 8px', padding: '7px 12px', borderRadius: '14px', background: 'rgba(8,12,24,0.82)', color: '#f2f5fb', pointerEvents: 'auto', touchAction: 'none',
      font: '600 11px/1.3 -apple-system, "Segoe UI", system-ui, sans-serif', zIndex: '3',
    });
    bar.addEventListener('pointerdown', (e) => e.stopPropagation());
    const hint = document.createElement('div');
    hint.textContent = 'Drag any button to move it. Tap one, then - / + to size it. Drop skills or items on the small round ones.';
    hint.style.flex = '1 1 240px';
    bar.append(hint);
    const row = document.createElement('div');
    Object.assign(row.style, { display: 'flex', gap: '6px', alignItems: 'center', flexWrap: 'wrap' });
    const pick = this.picked === 'stick' ? t.stick : t.buttons.find((b) => b.id === this.picked);
    if (pick) {
      const step = (d) => () => { pick.s = Math.round(Math.min(2.5, Math.max(0.4, (pick.s || 1) + d)) * 100) / 100; this.render(); };
      row.append(this.pill('-', step(-0.1)), this.pill('+', step(0.1)));
      if (pick !== t.stick) row.append(this.pill('REMOVE', () => { t.buttons = t.buttons.filter((b) => b !== pick); this.picked = null; this.render(); }));
    }
    if (t.buttons.length < TOUCH_MAX_BUTTONS) {
      row.append(this.pill('+ SLOT', () => {
        const id = Math.max(0, ...t.buttons.map((b) => b.id)) + 1;
        t.buttons.push({ id, x: 0.5, y: 0.5, s: 0.72, b: null });
        this.picked = id; this.render();
      }));
    }
    row.append(this.pill('RESET', () => { const k = { show: t.show, size: t.size, opacity: t.opacity }; Object.assign(t, defaultTouch(), k); this.picked = null; this.render(); }),
      this.pill('DONE', () => this.edit(false), true));
    bar.append(row);
    this.el.append(bar);
  }
  /** A control in edit mode: dragged it moves (kept 3% in from the edges), tapped it is picked (for - / + and Remove). */
  editable(el, at, id, d) {
    el.style.border = `2px dashed ${this.picked === id ? '#fff' : '#ffd21e'}`;
    el.style.background = this.picked === id ? 'rgba(70,110,210,0.55)' : 'rgba(0,0,64,0.45)';
    el.addEventListener('pointerdown', (e) => {
      e.preventDefault(); e.stopPropagation();
      try { el.setPointerCapture(e.pointerId); } catch { /* a pointer the browser no longer tracks */ }
      const x0 = e.clientX, y0 = e.clientY, r = this.el.getBoundingClientRect();
      let moved = false;
      const move = (ev) => {
        if (ev.pointerId !== e.pointerId) return;
        if (!moved && Math.hypot(ev.clientX - x0, ev.clientY - y0) < 6) return;
        moved = true;
        const fit = (v) => Math.min(0.97, Math.max(0.03, v));
        at.x = fit((ev.clientX - r.left) / r.width); at.y = fit((ev.clientY - r.top) / r.height);
        el.style.left = `calc(${at.x * 100}% - ${d / 2}px)`; el.style.top = `calc(${at.y * 100}% - ${d / 2}px)`;
      };
      const up = (ev) => {
        if (ev.pointerId !== e.pointerId) return;
        for (const t of ['pointermove', 'pointerup', 'pointercancel']) el.removeEventListener(t, t === 'pointermove' ? move : up);
        if (!moved) { this.picked = id; this.render(); }
        else saveControls(this.g.controls);
      };
      el.addEventListener('pointermove', move); el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up);
    });
  }

  /** A round panel centred at (fx, fy) of the view, `d` px across. */
  disc(fx, fy, d, opacity) {
    const el = document.createElement('div');
    Object.assign(el.style, {
      position: 'absolute', left: `calc(${fx * 100}% - ${d / 2}px)`, top: `calc(${fy * 100}% - ${d / 2}px)`,
      width: `${d}px`, height: `${d}px`, borderRadius: '50%', background: 'rgba(0,0,64,0.627)', border: '2px solid #fff',
      boxSizing: 'border-box', display: 'flex', alignItems: 'center', justifyContent: 'center', opacity: String(opacity ?? 0.8),
      pointerEvents: 'auto', touchAction: 'none', userSelect: 'none', webkitUserSelect: 'none',
    });
    return el;
  }

  /** Each button's icon (and item count) from its binding; skill and item icons can arrive late. */
  refreshIcons() {
    if (this.el.style.display === 'none') return;
    for (const el of this.el.querySelectorAll('[data-id]')) {
      const b = this.layout.buttons.find((x) => String(x.id) === el.dataset.id)?.b;
      const label = bindingLabel(b), node = b && !label && this.g.bindingIcon(b);
      const img = el.querySelector('img'), count = el.querySelector('span'), word = el.querySelector('b');
      word.textContent = label || ''; word.style.display = label ? '' : 'none';
      const src = node?._canvas ? `${this.g.assets.base}/${node._canvas}` : '';
      if (img.dataset.src !== src) { img.dataset.src = src; if (src) img.src = src; else img.removeAttribute('src'); img.style.display = src ? '' : 'none'; }
      count.textContent = b?.type === 2 ? String(this.g.itemCount?.(b.action) || 0) : '';
    }
  }

  buttonDown(e, el, code) {
    e.preventDefault();
    try { el.setPointerCapture(e.pointerId); } catch { /* a pointer the browser no longer tracks */ }
    this.held.set(e.pointerId, new Set([code]));
    el.style.background = 'rgba(70,110,210,0.8)';
    // let go: lifted, cancelled, its capture lost, or ended from outside (no ev)
    const up = (ev) => {
      if (ev && ev.pointerId !== e.pointerId) return;
      this.held.delete(e.pointerId); this.ends.delete(e.pointerId);
      el.style.background = 'rgba(0,0,64,0.627)';
      for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) el.removeEventListener(t, up);
      this.sync();
    };
    this.ends.get(e.pointerId)?.();
    this.ends.set(e.pointerId, up);
    for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) el.addEventListener(t, up);
    this.sync();
  }

  stickDown(e, base, knob) {
    e.preventDefault();
    try { base.setPointerCapture(e.pointerId); } catch { /* a pointer the browser no longer tracks */ }
    const r = base.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2, radius = r.width / 2;
    const move = (ev) => {
      if (ev.pointerId !== e.pointerId) return;
      let dx = ev.clientX - cx, dy = ev.clientY - cy;
      const len = Math.hypot(dx, dy), max = radius - knob.offsetWidth / 4;
      if (len > max) { dx *= max / len; dy *= max / len; }
      knob.style.transform = `translate(${dx}px, ${dy}px)`;
      // left / right once the knob is a third of the way out, up to 60 degrees off level; up / down only pushed half
      // way out within 30 degrees of straight up or down, so a thumb that drifts while running doesn't hold up (and
      // walk into a portal)
      const codes = new Set(), ax = Math.abs(dx), ay = Math.abs(dy);
      if (ax > radius * 0.33 && ay < ax * 1.73) codes.add(dx < 0 ? 'left' : 'right');
      if (ay > radius * 0.5 && ax < ay * 0.58) codes.add(dy < 0 ? 'up' : 'down');
      // up held into a new map needs a fresh push: let go of up first (you'd go straight back through the portal)
      if (this.upLocked) { if (codes.has('up')) codes.delete('up'); else this.upLocked = false; }
      this.held.set(e.pointerId, codes);
      this.sync();
    };
    // let go: lifted, cancelled, its capture lost, or ended from outside (no ev)
    const up = (ev) => {
      if (ev && ev.pointerId !== e.pointerId) return;
      knob.style.transform = '';
      this.held.delete(e.pointerId); this.ends.delete(e.pointerId);
      base.removeEventListener('pointermove', move);
      for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) base.removeEventListener(t, up);
      this.sync();
    };
    this.ends.get(e.pointerId)?.();
    this.ends.set(e.pointerId, up);
    base.addEventListener('pointermove', move);
    for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) base.addEventListener(t, up);
    move(e);
  }

  /** Everything the fingers hold now, as one source of the input. */
  sync() {
    const all = new Set();
    for (const codes of this.held.values()) for (const c of codes) all.add(c);
    this.g.input.setHeld('touch', all);
  }

  // ---------------------------------------------------------------- drag-to-bind (ui/dragbind.js)
  /** A skill or item is being dragged from a sheet: the controls show (turned on if they were off) and rise over the sheet. */
  dragStart() {
    const t = this.layout;
    if (t.show === 'off') { t.show = 'auto'; saveControls(this.g.controls); this.render(); }
    this.dragging = true;
    this.el.style.zIndex = '7';
  }
  dragEnd() {
    this.dragging = false;
    this.el.style.zIndex = '5';
    this.mark(null);
  }
  /** The button under (x, y), within a finger's reach of its edge: its element, or null. */
  buttonAt(x, y) {
    let best = null, near = Infinity;
    for (const el of this.el.querySelectorAll('[data-id]')) {
      const r = el.getBoundingClientRect(), d = Math.hypot(x - (r.left + r.width / 2), y - (r.top + r.height / 2));
      if (d < r.width / 2 + 10 && d < near) { best = el; near = d; }
    }
    return best;
  }
  /** Light the button under the finger. */
  mark(el) {
    for (const n of this.el.querySelectorAll('[data-id]')) n.style.boxShadow = n === el ? '0 0 0 3px #ffd25e, 0 0 14px rgba(255, 210, 94, 0.9)' : '';
  }
  dragOver(x, y) { this.mark(this.buttonAt(x, y)); }
  /** The finger lifted at (x, y) with binding `b`: the button there takes it (and it leaves any other). True if one did. */
  drop(x, y, b) {
    const el = this.buttonAt(x, y);
    if (!el) return false;
    const btn = this.layout.buttons.find((o) => String(o.id) === el.dataset.id);
    if (!btn || isFunctionBinding(btn.b)) return false;   // (Attack, Jump...: a skill or item doesn't take a function's place)
    for (const o of this.layout.buttons) if (o !== btn && o.b && o.b.type === b.type && o.b.action === b.action) o.b = null;
    btn.b = { type: b.type, action: b.action };
    saveControls(this.g.controls);
    this.render();
    return true;
  }
  /** Hidden while Key Setting is open (the layout is edited there, and the buttons would cover the window). */
  suspend(on) { this.suspended = on; this.el.style.visibility = on ? 'hidden' : ''; if (on) { this.editing = false; this.release(); } }
  release() {
    for (const end of [...this.ends.values()]) end();
    this.held.clear(); this.g.input?.setHeld('touch', new Set());
  }
  /** A new map: up from the stick stops until the stick leaves up. */
  mapChanged() {
    let had = false;
    for (const codes of this.held.values()) if (codes.delete('up')) had = true;
    if (had) { this.upLocked = true; this.sync(); }
  }
}
