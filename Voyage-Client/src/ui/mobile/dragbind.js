/**
 * Drag-to-bind for MOBILE UI's sheets: hold a skill or an item for a moment, then drag it (a ghost icon follows the
 * finger) onto one of the touch controls' buttons. The sheet fades while it is dragged so the buttons show through;
 * the button under the finger lights up and takes the skill or item when the finger lifts (TouchControls.drop).
 * A finger that moves before the hold is up is a scroll of the list and is left alone.
 */
const HOLD = 260, SLOP = 8;

/**
 * Make `node` draggable.
 * @param hud  the MobileHud (its game, its element and its sheets)
 * @param get  () => the binding {type, action} the node stands for, or null when it can't go on a button
 * @param icon () => the picture's src for the ghost
 */
export function dragBind(node, hud, get, icon) {
  node.addEventListener('pointerdown', (e) => {
    if (e.button > 0) return;
    const b = get();
    if (!b) return;
    const g = hud.g, touch = g.touch, id = e.pointerId, x0 = e.clientX, y0 = e.clientY, mouse = e.pointerType === 'mouse';
    let active = false, ghost = null, timer = null;
    const stopTouch = (ev) => { if (ev.cancelable) ev.preventDefault(); };
    const start = () => {
      active = true;
      ghost = document.createElement('img');
      ghost.src = icon() || '';
      Object.assign(ghost.style, {
        position: 'fixed', zIndex: '100001', pointerEvents: 'none', width: '44px', height: '44px', objectFit: 'contain', imageRendering: 'pixelated',
        transform: 'translate(-50%, -70%) scale(1.25)', filter: 'drop-shadow(0 4px 6px rgba(0,0,0,0.6))', left: `${x0}px`, top: `${y0}px`,
      });
      document.body.append(ghost);
      hud.el.classList.add('mh-dragging');
      hud.sheets.sliding = 'drag';   // (the sheet isn't drawn again under the finger)
      touch?.dragStart();
      addEventListener('touchmove', stopTouch, { capture: true, passive: false });   // (no scroll once it is a drag)
      try { navigator.vibrate?.(12); } catch { /* not here */ }
    };
    const move = (ev) => {
      if (ev.pointerId !== id) return;
      if (!active) {
        // a touch that moves before the hold is up is a scroll (the browser takes it); a mouse starts at once
        if (Math.hypot(ev.clientX - x0, ev.clientY - y0) > (mouse ? 6 : SLOP)) { if (mouse) start(); else end(false); }
        return;
      }
      ghost.style.left = `${ev.clientX}px`; ghost.style.top = `${ev.clientY}px`;
      touch?.dragOver(ev.clientX, ev.clientY);
    };
    const up = (ev) => {
      if (ev.pointerId !== id) return;
      if (active) { ev.stopPropagation(); ev.preventDefault(); }
      end(ev.type === 'pointerup' && active, ev);
    };
    const end = (drop, ev) => {
      clearTimeout(timer);
      removeEventListener('pointermove', move, true);
      removeEventListener('pointerup', up, true);
      removeEventListener('pointercancel', up, true);
      if (!active) return;
      removeEventListener('touchmove', stopTouch, true);
      const ok = drop && touch?.drop(ev.clientX, ev.clientY, b);
      ghost.remove();
      hud.el.classList.remove('mh-dragging');
      hud.sheets.sliding = null;
      touch?.dragEnd();
      // the finger lifting right where it started isn't a tap on the node
      hud.tappedAt = performance.now();
      if (ok) hud.sheets.render();
    };
    addEventListener('pointermove', move, true);
    addEventListener('pointerup', up, true);
    addEventListener('pointercancel', up, true);
    if (!mouse) timer = setTimeout(start, HOLD);
  });
}
