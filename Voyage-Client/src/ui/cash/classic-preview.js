/**
 * The Classic Cash Shop's Preview panel (UI/CashShopUI.img/preview): the job and character names over the scene, the
 * scene's five backdrops and zoom (the two small buttons on its left), the attack button, the chat box and its button,
 * and the six slots under it that hold what has been tried on (click one to take it off; the arrows page through more).
 *
 * These are ClassicCashShopWin's own methods (classic-cashshop.js copies them on), so `this` is that window.
 */
import { uiText, editBox, placeBox } from '../kit/wzui.js';
import { allCanvases } from '../kit/win.js';
import { jobName } from '../../data/data.js';
import { drawParts } from '../../characters/character.js';
import { PHYS } from '../../world/physics.js';
import { ACTION } from '../../input/keymap.js';
import { nameTag } from '../../render/nametags.js';

const SLOTS = { x: 192, y: 330, pitch: 226 / 6, size: 34, n: 6 };
export const ZOOMS = [1, 1.5, 2];
const SCENE = { x: 183, y: 121, w: 243, h: 171 };
/** Each backdrop's floor (where the feet stand), the ladder on its right, and how far along the floor one can walk. */
const MAPS = [
  { ground: 128, ladderX: 187 }, { ground: 127, ladderX: 183 }, { ground: 128, ladderX: 185 }, { ground: 126, ladderX: 182 }, { ground: 126, ladderX: 182 },
].map((m) => ({ ...m, ladderTop: 12, left: 16, right: 227 }));

export class ClassicPreviewPanel {
  /** Everything the panel needs drawn, for the shop to load with the rest. */
  previewArt() {
    const P = this.C.preview;
    return [...[0, 1, 2, 3, 4].flatMap((k) => [P[`layer:preview_back${k}`], ...allCanvases(P[`button:preview_back${k}`])]), P['layer:preview_back'], P['layer:zoom_frame'],
      ...['button:preview_back', 'button:zoom', 'button:zoomIn', 'button:zoomOut', 'button:playAction', 'button:chat', 'button:prev', 'button:next', 'button:petOn', 'button:petOff'].flatMap((k) => allCanvases(P[k]))];
  }
  setupPreview() {
    const P = this.C.preview, at = (node, fn) => this.button(node, 0, 0, fn);
    Object.assign(this, { pvBack: 0, pvZoom: 0, pvPanel: null, pvAttack: false, pvPage: 0, avChat: null });
    this.av = { x: 100, y: MAPS[0].ground, vx: 0, vy: 0, ground: true, ladder: false, right: false, action: 'stand1', frame: 0, t: 0 };
    this.btBack = at(P['button:preview_back'], () => { this.pvPanel = this.pvPanel === 'back' ? null : 'back'; });
    this.btZoom = at(P['button:zoom'], () => { this.pvPanel = this.pvPanel === 'zoom' ? null : 'zoom'; });
    this.btBacks = [0, 1, 2, 3, 4].map((k) => at(P[`button:preview_back${k}`], () => { this.pvBack = k; this.pvPanel = null; }));
    this.btPetOn = at(P['button:petOn'], () => this.togglePetButton());
    this.btPetOff = at(P['button:petOff'], () => this.togglePetButton());
    this.btZoomIn = at(P['button:zoomIn'], () => { this.pvZoom = Math.min(ZOOMS.length - 1, this.pvZoom + 1); });
    this.btZoomOut = at(P['button:zoomOut'], () => { this.pvZoom = Math.max(0, this.pvZoom - 1); });
    this.btAttack = at(P['button:playAction'], () => { this.pvAttack = !this.pvAttack; });
    this.btChat = at(P['button:chat'], () => this.sendPreviewChat());
    this.btPrev = at(P['button:prev'], () => { this.pvPage = Math.max(0, this.pvPage - 1); });
    this.btNext = at(P['button:next'], () => { this.pvPage = Math.min(this.pvPages() - 1, this.pvPage + 1); });
    const box = P['edit:chatinput'];
    this.chatBox = editBox(this, box.rb[0] - box.lt[0], box.rb[1] - box.lt[1] + 2, 60);
    this.chatBox.el.addEventListener('keydown', (e) => { e.stopPropagation(); if (e.key === 'Enter') this.sendPreviewChat(); });
  }
  sendPreviewChat() {
    const text = this.chatBox.value.trim();
    if (!text) return;
    this.avChat = { text, until: performance.now() + 5000 };
    this.chatBox.value = '';
  }
  /** What has been tried on: the worn items that are not what the character wears. */
  triedList() {
    const own = new Set(this.g.look?.equipIds || []);
    return (this.worn || []).filter((id) => !own.has(id));
  }
  pvPages() { return Math.max(1, Math.ceil(this.triedList().length / SLOTS.n)); }
  slotRect(i) { return [SLOTS.x + i * SLOTS.pitch, SLOTS.y, SLOTS.size, SLOTS.size]; }
  /** The item in the slot at a point of the window, or 0. */
  slotItemAt(lx, ly) {
    const list = this.triedList();
    for (let i = 0; i < SLOTS.n; i++) {
      const [x, y, w, h] = this.slotRect(i);
      if (lx >= x && lx < x + w && ly >= y && ly < y + h) return list[this.pvPage * SLOTS.n + i] || 0;
    }
    return 0;
  }
  slotDown(lx, ly) {
    const id = this.slotItemAt(lx, ly);
    if (!id) return false;
    const c = this.tried.get(id);
    if (c) this.tryOn(c); else this.tryPrize(id);
    return true;
  }

  /** The panel's own drawing, over the scene (the buttons come after, from the window). */
  drawPreviewPanel(ctx, putO, late) {
    const P = this.C.preview, m = this.mgr;
    this.pvPage = Math.min(this.pvPage, this.pvPages() - 1);
    // the two names: the job in the left box, the character in the right
    const st = this.stats || {};
    uiText(ctx, jobName(st.job ?? 0), P['vector:jobName'][0], P['vector:jobName'][1], { color: '#000', size: 12, align: 'center' });
    uiText(ctx, this.g.player?.name || '', P['vector:charName'][0], P['vector:charName'][1], { color: '#000', size: 12, align: 'center' });
    // the panels the two small buttons open
    if (this.pvPanel === 'back') putO(P['layer:preview_back']);
    if (this.pvPanel === 'zoom') putO(P['layer:zoom_frame']);
    this.btBacks.forEach((b) => { b.visible = this.pvPanel === 'back'; });
    this.btPetOn.visible = !!this.pvPet; this.btPetOff.visible = !this.pvPet;   // the one that says what the pet is now
    this.btZoom.visible = this.pvPanel !== 'back';   // under the backdrop list: not for its clicks (a hidden button takes none)
    this.btZoomIn.visible = this.btZoomOut.visible = this.pvPanel === 'zoom';
    const many = this.triedList().length > SLOTS.n;
    this.btPrev.visible = this.btNext.visible = many;
    this.btPrev.enabled = this.pvPage > 0; this.btNext.enabled = this.pvPage < this.pvPages() - 1;
    if (this.pvPanel === 'back') late.push(() => { const n = P[`button:preview_back${this.pvBack}`].checked?.[0]; if (n) { const i = m.image(n); if (i) ctx.drawImage(i, -n.origin[0], -n.origin[1]); } });
    // the six slots
    const list = this.triedList();
    for (let i = 0; i < SLOTS.n; i++) {
      const id = list[this.pvPage * SLOTS.n + i];
      if (!id) continue;
      const img = m.image(m.icon(id)), [x, y, w, h] = this.slotRect(i);
      if (img) ctx.drawImage(img, Math.round(x + (w - img.width) / 2), Math.round(y + (h - img.height) / 2));
    }
    // the chat box, over its place
    const box = P['edit:chatinput'];
    placeBox(this, this.chatBox, box.lt[0], box.lt[1] - 1);
  }
  pvMap() { return MAPS[this.pvBack || 0]; }

  /**
   * The arrow keys and the jump key move the character about the scene: walk along the floor, jump, climb the ladder
   * on the right (up / down at it; a jump with a direction leaves it), and the attack key swings the weapon.
   */
  moveAvatar(dt) {
    const a = this.av, M = this.pvMap(), look = this.preview, g = this.g, inp = g.input;
    const on = !this.mgr.modal && !/^(INPUT|TEXTAREA)$/.test(document.activeElement?.tagName || '');
    const is = (k) => on && !!inp?.is(k);
    const dir = (is('right') ? 1 : 0) - (is('left') ? 1 : 0);
    const jump = on && (g.keysFor?.(5, ACTION.JUMP) || []).some((c) => inp?.is(c));
    const jumpHit = jump && !this.avJump;
    this.avJump = jump;
    const attack = on && (g.keysFor?.(5, ACTION.ATTACK) || []).some((c) => inp?.is(c));
    if ((attack && !this.avAttack || this.pvAttack) && !a.attack && a.ground && !a.ladder) { a.attack = look.shootAction?.() || look.attackAction(); a.vx = 0; }
    this.avAttack = attack;
    let moving = false;
    if (a.ladder) {
      const v = (is('down') ? 1 : 0) - (is('up') ? 1 : 0);
      if (jumpHit && dir) { a.ladder = false; a.vx = dir * PHYS.walk; a.vy = -PHYS.jump / 2; a.right = dir > 0; }
      else {
        a.y = Math.max(M.ladderTop, a.y + v * PHYS.climb * dt);
        moving = v !== 0;
        if (a.y >= M.ground) { a.y = M.ground; a.ladder = false; a.ground = true; }
      }
    } else {
      const nearLadder = Math.abs(a.x - M.ladderX) <= 12 && a.y >= M.ladderTop && a.y <= M.ground;
      if (is('up') && nearLadder && !a.attack) { a.ladder = true; a.ground = false; a.x = M.ladderX; a.vx = a.vy = 0; }
      else if (a.ground && a.attack) a.vx = 0;
      else if (a.ground) {
        a.vx = dir * PHYS.walk;
        if (dir) a.right = dir > 0;
        if (jumpHit) { a.vy = -PHYS.jump; a.ground = false; }
        a.y = M.ground;   // (the backdrop may have changed)
      } else {
        a.vy = Math.min(PHYS.maxFall, a.vy + PHYS.gravity * dt);
        a.y += a.vy * dt;
        if (a.y >= M.ground) { a.y = M.ground; a.vy = 0; a.ground = true; }
      }
      a.x = Math.max(M.left, Math.min(M.right, a.x + a.vx * dt));
    }
    const action = a.attack || (a.ladder ? 'ladder' : !a.ground ? 'jump' : a.vx ? look.walkAction() : look.standAction());
    if (action !== a.action) { a.action = action; a.frame = 0; a.t = 0; }
    if (a.ladder && !moving) return;
    a.t += dt * 1000;
    const n = Math.max(1, look.frameCount(action));
    while (a.t >= look.delay(action, a.frame)) {
      a.t -= look.delay(action, a.frame);
      if (a.attack && a.frame + 1 >= n) { a.attack = null; break; }   // the swing plays once (the attack button starts the next)
      a.frame = (a.frame + 1) % n;
    }
  }
  /** The character in the scene, moved a step, with its pet and its chat balloon. */
  drawAvatar(ctx) {
    const look = this.preview;
    if (!look) return;
    const now = performance.now(), dt = Math.min(0.05, (now - (this.avAt || now)) / 1000), a = this.av;
    this.avAt = now;
    this.moveAvatar(dt);
    this.movePet(dt);
    const parts = look.compose(a.action, a.frame, a.expr);
    const z = ZOOMS[this.pvZoom || 0], x = SCENE.x + a.x, y = SCENE.y + a.y;
    ctx.save(); ctx.beginPath(); ctx.rect(SCENE.x, SCENE.y, SCENE.w, SCENE.h); ctx.clip();
    ctx.translate(x, y); ctx.scale(z, z); ctx.translate(-x, -y);
    this.drawPet(ctx);
    drawParts(ctx, this.mgr.assets, parts, x, y, a.right);

    ctx.restore();
    if (this.avChat && now < this.avChat.until) this.g.vfx?.drawBalloon(ctx, { x: 0, y: 0 }, { x, y }, this.avChat.text, String(look.chatBalloon || 0));
  }

  /** The pet button: puts a pet beside the character (the last one tried, else your own) or sends it away. */
  togglePetButton() {
    if (this.pvPet) { this.pvPet = null; return; }
    const own = [...(this.g.pets?.values?.() || [])].find((p) => p.mine);
    const id = this.lastPetTried || own?.id;
    if (id) this.togglePet(id);
  }
  /** A pet tried on walks beside the character (one at a time); trying the same pet again puts it away. */
  async togglePet(id) {
    this.lastPetTried = id;
    if (this.pvPet?.id === id) { this.pvPet = null; return; }
    const seq = (this.petSeq = (this.petSeq || 0) + 1), a = this.mgr.assets;
    const node = await a.json(`Item/Pet/${id}.img`);
    if (!node || seq !== this.petSeq) return;
    await a.preload(allCanvases({ stand0: node.stand0, move: node.move }));
    const M = this.pvMap();
    this.pvPet = { id, node, x: Math.max(M.left, Math.min(M.right, this.av.x + 40)), right: false, action: 'stand0', frame: 0, t: 0, hello: performance.now() + 3000 };
  }
  /** A lone pet aims for the character's x: it walks once more than 50px off and stops within 50px. */
  movePet(dt) {
    const p = this.pvPet, av = this.av;
    if (!p) return;
    const gap = av.x - p.x, far = Math.abs(gap) > 50;
    if (far) { p.x += Math.sign(gap) * Math.min(Math.abs(gap) - 49, 125 * dt); p.right = gap > 0; }
    else if (Math.abs(gap) > 4) p.right = gap > 0;
    const action = far && p.node.move ? 'move' : 'stand0';
    if (action !== p.action) { p.action = action; p.frame = 0; p.t = 0; }
    const n = []; for (let i = 0; p.node[action]?.[i]; i++) n.push(p.node[action][i]);
    if (!n.length) return;
    p.t += dt * 1000;
    while (p.t >= (Number(n[p.frame % n.length]?.delay) || 150)) { p.t -= Number(n[p.frame % n.length]?.delay) || 150; p.frame = (p.frame + 1) % n.length; }
  }
  drawPet(ctx) {
    const p = this.pvPet, m = this.mgr;
    if (!p) return;
    const f = p.node[p.action]?.[p.frame] || p.node.stand0?.[0], img = f && m.image(f);
    const x = SCENE.x + p.x, y = SCENE.y + this.pvMap().ground;
    if (img) {
      const o = f.origin || [img.width / 2, img.height];
      ctx.save();
      if (p.right) { ctx.translate(x, y); ctx.scale(-1, 1); ctx.drawImage(img, -o[0], -o[1]); } else ctx.drawImage(img, x - o[0], y - o[1]);
      ctx.restore();
    }
    nameTag(ctx, m.itemName(p.id) || '', x, y + 2);
    if (performance.now() < p.hello) this.g.vfx?.drawBalloon(ctx, { x: 0, y: 0 }, { x, y: y - (Number(p.node.stand0?.[0]?.origin?.[1]) || 33) + 77 }, 'Hello!', 'npc');
  }
}
