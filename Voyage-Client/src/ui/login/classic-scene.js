import { webLogin } from '../../net/web-account.js';
import { GameMap } from '../../world/map.js';
import { LoginSession } from '../../net/login.js';
import { wsTransport } from '../../net/connection.js';
import { WzSprite, WzButton, TextField, uiText, wrapText } from '../kit/wzui.js';
import { music, sfx } from '../../data/audio.js';
import { bridgeUrl } from './login-ui.js';
import { NOTICE, LOGIN_NOTICE, WORLD_BUSY, WORLD_FULL, CHAR_FACING_RIGHT, hitLook, advanceLooks } from './login-scene.js';
import { CharacterLook, drawParts, lookCanvases } from '../../characters/character.js';
import { lookEquipIds } from '../../net/proto.js';
import { jobName } from '../../data/data.js';

/**
 * The Classic intro buttons are opaque wood rectangles laid over the signboard, and their grain is only close to the
 * board's, so a hard edge shows. A copy with the outer few pixels faded out lets the board's own wood blend in.
 */
const FEATHER = 4, feathered = new Map();
function feather(img) {
  if (!img) return img;
  let out = feathered.get(img);
  if (out) return out;
  const w = img.width, h = img.height;
  out = document.createElement('canvas'); out.width = w; out.height = h;
  const c = out.getContext('2d');
  c.drawImage(img, 0, 0);
  const d = c.getImageData(0, 0, w, h), px = d.data;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const edge = Math.min(x, y, w - 1 - x, h - 1 - y);
      if (edge < FEATHER) px[(y * w + x) * 4 + 3] *= (edge + 0.5) / (FEATHER + 0.5);
    }
  }
  c.putImageData(d, 0, 0);
  feathered.set(img, out);
  return out;
}
class FeatherButton extends WzButton {
  draw(ctx, assets) { super.draw(ctx, { image: (n) => feather(assets.image(n)) }); }
}

/**
 * MapleStory Classic World login (the replacement for login-scene.js, built screen by screen). It is drawn on
 * a 1366x768 canvas, inside Classic's book frame (Login.img/Common/classicFrame), over the UI/MapLogin.img scene.
 * Data: UI/ClassicLogin.img + UI/ClassicMapLogin.img, installed by tools/install-classic-login.mjs.
 * Open it with ?login=classic. So far: the title screen (ID and password, then the login check).
 */
/** Classic's world 80: its plank and header art stand for the one world this server has. */
const WINDIA = 80;
export const CW = 1366, CH = 768;
/**
 * Login.img/ClassicIntro is laid out for the signboard sitting with its top-left at (285, 217); the scene puts
 * that board at (565, 206) on this canvas, so the intro's coordinates are shifted by this much.
 */
// intro (ClassicIntro) coordinates -> canvas. Fitted by matching every button's edge pixels to the Title signboard art (all seven agree within 1px).
const TITLE_DOWN = 10;
const INTRO = { x: 282, y: -3 + TITLE_DOWN };
const store = {
  get(k) { try { return localStorage.getItem(k); } catch { return null; } },
  set(k, v) { try { localStorage.setItem(k, v); } catch { /* ignore */ } },
};

/** The v83 login notice numbers (login-scene.js's NOTICE and LOGIN_NOTICE) as Classic's Login.img/Notice/text names them. */
const V83_NOTICE = {
  3: 'incorrectPassword', 5: 'alreadyUsedName', 6: 'availableName', 9: 'insufficientCharacterSlot', 10: 'cannotUseThisName', 13: 'confirmDeleteCharacterPermanently',
  14: 'cannotProcessRequest', 15: 'clientAlreadyRunning', 16: 'blockedID', 17: 'loginAlready', 18: 'cannotProcessRequest', 19: 'loginTroubleAskSupport',
  20: 'notRegisteredID', 21: 'cannotProcessRequest', 22: 'unableLogOnToGameSvr', 23: 'unableToConnectToGameSvr', 24: 'errorOnConnectToGameSvr',
  28: 'incorrectFormOfID', 33: 'cannotLoginToProtectAccount', 93: 'incorrectPIC',
};
// the page's glide: how fast it eases (per second) and how near its place counts as arrived for clicks
const PAN_RATE = 9, PAN_DONE = 14;

export class ClassicLoginScene {
  constructor(root, assets) {
    this.root = root; this.assets = assets;
    this.canvas = document.createElement('canvas');
    this.canvas.width = CW; this.canvas.height = CH;
    this.canvas.className = 'login-canvas';
    // 16:9, as large as the window allows (the shared .login-canvas rule is 4:3)
    this.canvas.style.width = `min(100vw, calc(100vh * ${CW} / ${CH}))`;
    this.canvas.style.height = `min(100vh, calc(100vw * ${CH} / ${CW}))`;
    this.layer = document.createElement('div');
    this.layer.className = 'login-layer';
    // browser autofill paints inputs light blue with black text: keep them on the wood, white
    const st = document.createElement('style');
    st.textContent = '.login-layer input:-webkit-autofill{-webkit-text-fill-color:#fff;caret-color:#fff;transition:background-color 99999s 0s}';
    this.layer.append(st);
    root.replaceChildren(this.canvas, this.layer);
    this.ctx = this.canvas.getContext('2d');
    this.screen = null; this.dialogs = []; this.fields = [];
    this.mouse = { x: -1, y: -1 };
  }

  // ------------------------------------------------------------------ setup / loop
  async init() {
    const a = this.assets;
    this.L = await a.json('UI/ClassicLogin.img');
    this.L.CameraPos.Title[1] -= TITLE_DOWN;   // the title page sits a few px lower, so the sky strips under its torn edge are covered by the frame
    this.L.CameraPos.CharSelect = [-80, -483];   // the real client's character page sits ~88px lower than the data's camera puts it (matched to a screenshot)
    this.scene = new GameMap(a, 0);
    await this.scene.load(null, { path: 'UI/ClassicMapLogin.img', life: false });
    // the world tags and scroll of the old World Select are the new screen's own art now
    for (const l of this.scene.layers) for (const o of l.objs) if (o.l0 === 'WorldSelect') o.visible = false;
        music.play('BgmUI/' + (this.L.BGM?.Title || 'TitleClassic'));
    this.frame = new WzSprite(this.L.Common.classicFrame, CW / 2, CH / 2);
    await a.preload(this.frame.frames());
    this.servers = await fetch('servers.json').then((r) => r.json()).catch(() => ['gameserver']);
    this.camera = [...this.L.CameraPos.Title];
    this.camTarget = this.camera;
    this.bindInput();
    this.fitResolution();
    const relayout = () => { this.fitResolution(); this.layoutFields(); };
    addEventListener('resize', relayout, { signal: this.listening.signal });
    const loop = (t) => {
      const dt = Math.min(0.05, (t - (this.lastT || t)) / 1000); this.lastT = t;
      this.update(dt); this.draw();
      if (!this.stopped) requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
  }

  destroy() {
    this.stopped = true;
    this.listening?.abort();
    for (const f of this.fields) f.remove();
    this.root.replaceChildren();
  }

  bindInput() {
    this.listening = new AbortController();
    const signal = this.listening.signal;
    const pos = (e) => {
      const r = this.canvas.getBoundingClientRect();
      return { x: ((e.clientX - r.left) / r.width) * CW, y: ((e.clientY - r.top) / r.height) * CH };
    };
    this.canvas.addEventListener('pointermove', (e) => { this.mouse = pos(e); this.hover(); });
    this.canvas.addEventListener('pointerdown', (e) => {
      this.mouse = pos(e); this.hover();
      for (const b of this.buttons()) b.down = b.enabled && b.hit(this.mouse.x, this.mouse.y);
      if (!this.dialogs.length) this.screen?.onPointer?.(this.mouse.x, this.mouse.y);
    });
    addEventListener('pointerup', (e) => {
      this.mouse = pos(e);
      const target = this.buttons().find((b) => b.down && b.enabled && b.hit(this.mouse.x, this.mouse.y));
      for (const b of this.buttons()) b.down = false;
      this.hover();
      if (target) { sfx.play('UI/BtMouseClick'); target.onClick?.(); }
    }, { signal });
    addEventListener('keydown', (e) => {
      const top = this.topLayer();
      if (this.panning() && !this.dialogs.length) return;
      if (e.key === 'Enter' && top?.onEnter) { e.preventDefault(); top.onEnter(); }
      else if (e.key === 'Escape' && top?.onEscape) { e.preventDefault(); top.onEscape(); }
    }, { signal });
  }

  topLayer() { return this.dialogs[this.dialogs.length - 1] || this.screen; }
  /** On its way: the last few pixels of the glide (an easing tail of a second or more) don't hold the buttons back. */
  panning() { return Math.abs(this.camera[0] - this.camTarget[0]) > PAN_DONE || Math.abs(this.camera[1] - this.camTarget[1]) > PAN_DONE; }
  buttons() { return this.panning() && !this.dialogs.length ? [] : this.topLayer()?.buttons || []; }
  hover() {
    for (const l of [this.screen, ...this.dialogs]) for (const b of l?.buttons || []) b.hover = false;
    let over = null;
    for (const b of this.buttons()) { b.hover = b.visible && b.hit(this.mouse.x, this.mouse.y); if (b.hover && b.enabled) over = b; }
    if (over && over !== this.hovered) sfx.play('UI/BtMouseOver');
    this.hovered = over;
    this.canvas.style.cursor = over ? 'pointer' : 'default';
  }

  update(dt) {
    const ms = dt * 1000;
    this.scene.update(dt);
    // the camera glides to the step's place, as the book's pages turn
    const k = 1 - Math.exp(-dt * PAN_RATE);
    for (let i = 0; i < 2; i++) {
      const d = this.camTarget[i] - this.camera[i];
      this.camera[i] = Math.abs(d) < 0.5 ? this.camTarget[i] : this.camera[i] + d * k;
    }
    if (this.camera[0] === this.camTarget[0] && this.camera[1] === this.camTarget[1]) this.leaving = null;
    for (const l of [this.screen, ...this.dialogs]) {
      for (const b of l?.buttons || []) b.update(ms);
      for (const s of l?.sprites || []) s.update(ms);
    }
    // the title's boxes ride the page with the rest of its screen, and show only once they are on it
    const off = this.offsetOf(this.screen);
    for (const f of this.fields) {
      f.rect.x = f.base.x + off[0]; f.rect.y = f.base.y + off[1];
      f.inside = f.rect.y >= 0 && f.rect.y + f.rect.h <= CH && f.rect.x >= 0 && f.rect.x + f.rect.w <= CW;
    }
    if (this.fields.length) this.layoutFields();
    // the fields are covered while a notice is up
    for (const f of this.fields) f.show(!this.dialogs.length && !f.hidden && f.inside);
  }

  /** Render at a whole multiple of 1366x768 so edges stay sharp on big or high-DPI screens. */
  fitResolution() {
    const r = this.canvas.getBoundingClientRect();
    if (!r.width) return;
    const S = Math.max(1, Math.min(3, Math.ceil((r.width * (devicePixelRatio || 1)) / CW - 0.01)));
    if (S === this.scale) return;
    this.scale = S;
    this.canvas.width = CW * S; this.canvas.height = CH * S;
    this.ctx.imageSmoothingEnabled = false;
  }

  draw() {
    const ctx = this.ctx, [cx, cy] = this.camera;
    ctx.setTransform(this.scale || 1, 0, 0, this.scale || 1, 0, 0);
    ctx.fillStyle = '#000'; ctx.fillRect(0, 0, CW, CH);
    const cam = { x: cx - CW / 2, y: cy - CH / 2, w: CW, h: CH };
    this.scene.drawBacks(ctx, cam, false);
    for (let l = 0; l < 8; l++) this.scene.drawLayer(ctx, cam, l);
    this.scene.drawBacks(ctx, cam, true);
    // what is on the page goes under the book's frame, which cuts it off at the page edges while it slides; the left page's
    // banner and Back button go over the frame
    for (const l of [this.leaving, this.screen]) if (l) this.drawLayerContent(ctx, l, false);
    this.frame.draw(ctx, this.assets);
    if (this.screen) this.drawLayerContent(ctx, this.screen, true);
    for (const d of this.dialogs) this.drawLayerContent(ctx, d);
  }

  /** How far a step's screen is from its place while the camera is still on its way: it is fixed to the page, like the scene. */
  offsetOf(l) { return l?.anchor ? [l.anchor[0] - this.camera[0], l.anchor[1] - this.camera[1]] : [0, 0]; }

  /** The screen's parts follow the page; those marked `fixed` (the left page's banner and Back) stay put, and are not kept by a screen on its way out. */
  drawLayerContent(ctx, l, fixed = false) {
    if (fixed) {
      for (const s of l.sprites || []) if (s.fixed) s.draw(ctx, this.assets);
      for (const b of l.buttons || []) if (b.fixed) b.draw(ctx, this.assets);
      return;
    }
    const [dx, dy] = this.offsetOf(l);
    ctx.save(); ctx.translate(Math.round(dx), Math.round(dy));
    for (const s of l.sprites || []) if (!s.fixed) s.draw(ctx, this.assets);
    for (const b of l.buttons || []) if (!b.fixed) b.draw(ctx, this.assets);
    l.drawFront?.(ctx);
    ctx.restore();
  }

  /** Puts a step's screen up; the one it replaces slides away with the page. */
  setScreen(layer, anchor) {
    layer.anchor = anchor;
    if (this.screen && this.screen !== layer) this.leaving = this.screen;
    this.screen = layer;
  }

  layoutFields() {
    const r = this.canvas.getBoundingClientRect(), root = this.root.getBoundingClientRect();
    const box = { left: r.left - root.left, top: r.top - root.top };
    for (const f of this.fields) f.layout(box, r.width / CW);
  }
  field(x, y, w, h, opts) {
    const f = new TextField(this.layer, x, y, w, h, opts);
    f.base = { x, y };
    this.fields.push(f);
    this.layoutFields();
    return f;
  }
  clearFields() { for (const f of this.fields) f.remove(); this.fields = []; }

  button(node, x, y, onClick) { return new WzButton(node, x, y, onClick); }

  // ------------------------------------------------------------------ notices
  /**
   * A modal notice: Login.img/Notice/backgrnd, a pre-rendered message (Notice/text/<n>) or plain text, and OK.
   * Resolves when it is closed.
   */
  async notice(text, kind = 'error', ask = false) {
    const N = this.L.Notice;
    if (typeof text === 'number') text = V83_NOTICE[text] || 'cannotProcessRequest';   // (Classic's messages are named, not numbered as the v83 screens')
    const bg = N.backgrnd[kind === 'error' ? 1 : 0];
    const x = Math.round((CW - bg._w) / 2), y = Math.round((CH - bg._h) / 2);
    return new Promise((resolve) => {
      const d = { buttons: [], sprites: [new WzSprite(bg, x, y)] };
      if (N.text[text]?._w) d.sprites.push(new WzSprite(N.text[text], x + 17, y + 21));
      else {
        const lines = String(text).replace(/\r\n?/g, '\n');
        d.drawFront = (ctx) => {
          const ls = wrapText(ctx, lines, bg._w - 34).slice(0, 7), top = y + 21 + Math.round((86 - ls.length * 15) / 2);
          ls.forEach((ln, i) => uiText(ctx, ln, x + bg._w / 2, top + i * 15, { color: '#5a3200', align: 'center' }));
        };
      }
      const close = () => { this.dialogs.splice(this.dialogs.indexOf(d), 1); this.hover(); resolve(true); };
      if (!ask) d.buttons.push(this.button(N.BtYes, x + bg._w - 50 - 14, y + bg._h - 23 - 12, close));
      else {
        // Yes and No side by side, No at the corner OK would take
        const answer = (v) => () => { this.dialogs.splice(this.dialogs.indexOf(d), 1); this.hover(); resolve(v); };
        const gap = (N.BtNo.normal[0]?._w || 50) + 6;
        d.buttons.push(this.button(N.BtYes, x + bg._w - 50 - 14 - gap, y + bg._h - 23 - 12, answer(true)), this.button(N.BtNo, x + bg._w - 50 - 14, y + bg._h - 23 - 12, answer(false)));
        d.onEnter = answer(true); d.onEscape = answer(false);
      }
      if (!ask) d.onEnter = d.onEscape = close;
      this.assets.preload([...d.sprites.flatMap((s) => s.frames()), ...d.buttons.flatMap((b) => b.frames())]).then(() => { this.dialogs.push(d); this.hover(); });
    });
  }

  // ------------------------------------------------------------------ flow
  /** Same contract as LoginScene.run(): resolves with the chosen character and channel (not built yet past the title). */
  async run() {
    await this.init();
    const demo = new URLSearchParams(location.search).get('demo');
    if (demo === 'server') await this.demoServerSelect();
    if (demo === 'char') await this.demoCharSelect();
    if (demo === 'newchar') { this.camera = [...this.L.CameraPos.NewChar]; await this.newChar({ id: 0 }, { id: 0 }); }
    // signed in on the site: its ticket logs in the first time, and the title screen is for any time after
    let auto = await webLogin(this.servers.includes(store.get('maple.server')) ? store.get('maple.server') : this.servers[0]);
    for (;;) {
      const creds = auto || await this.titleScreen();
      auto = null;
      try {
        const res = await this.session(creds);
        if (res) { this.destroy(); return res; }
      } catch (e) {
        console.error(e);
        await this.notice(NOTICE.CANT_CONNECT);
      }
      this.s?.close();
    }
  }

  /** ClassicIntro: the ID and password boxes on the signboard, the Login button, Save ID, Find ID / PW, Register, Homepage, Quit. */
  titleScreen() {
    const I = this.L.ClassicIntro, ox = INTRO.x, oy = INTRO.y;
    return new Promise((resolve) => {
      this.clearFields();
      this.camTarget = this.L.CameraPos.Title;
      const at = (v) => [v[0] + ox, v[1] + oy];
      const [ax, ay] = at(I['vector:textAccount']), [px, py] = at(I['vector:textPassword']);
      const fieldOpts = { max: 12, color: '#fff', font: '15px Arial' };
      const id = this.field(ax - 2, ay - 7, 188, 30, { ...fieldOpts, autocomplete: 'username' });
      const pw = this.field(px - 2, py - 7, 188, 30, { ...fieldOpts, password: true });
      let saveId = store.get('maple.saveid') !== '0';
      if (saveId) id.value = store.get('maple.user') || '';
      const server = this.servers.includes(store.get('maple.server')) ? store.get('maple.server') : this.servers[0];
      let sent = false;
      const submit = async () => {
        if (sent || this.dialogs.length) return;
        if (id.value.length < 4 || id.value.length > 12 || /[@.]/.test(id.value)) { await this.notice(NOTICE.BAD_ID); id.focus(); return; }
        if (pw.value.length < 5 || pw.value.length > 12) { await this.notice(NOTICE.WRONG_PASSWORD); pw.focus(); return; }
        sent = true;
        for (const b of layer.buttons) b.enabled = false;
        store.set('maple.saveid', saveId ? '1' : '0');
        store.set('maple.user', saveId ? id.value : '');
        store.set('maple.server', server);
        const creds = { user: id.value, password: pw.value, server };
        this.clearFields();
        resolve(creds);
      };
      const info = (msg) => () => this.notice(msg, 'info');
      // per-button pixel fit: where each button's art matches the signboard grain, relative to where its data puts it
      const nudge = { login: [2, 3], login_saved: [-2, -1], register: [1, -1], homepage: [2, -1], quit: [2, -1] };
      const btn = (key, fn) => Object.assign(new FeatherButton(I[`button:${key}`], ox + (nudge[key]?.[0] || 0), oy + (nudge[key]?.[1] || 0), fn));
      // the check box art lines up with the board 4px right and 2px down of where its data puts it
      const chk = I['check:check_saved'], [cx, cy] = at([chk.lt[0] + 4, chk.lt[1] + 2]);
      const layer = {
        sprites: ['effect0', 'effect1', 'effect2', 'effect3', 'effect4', 'effect5'].map((k) => new WzSprite(I[`animation:${k}`], ox, oy)),
        buttons: [
          btn('login', submit),
          btn('login_saved', () => { saveId = !saveId; }),
          btn('find_id', info('Please contact the server administrator to recover your ID.')),
          btn('find_pw', info('Please contact the server administrator to reset your password.')),
          btn('register', info('New IDs are registered automatically: just log in with the ID and password you want.')),
          btn('homepage', () => window.open('https://github.com/comcad/Voyage-Client', '_blank', 'noopener')),
          btn('quit', info('You can simply close this browser tab to quit.')),
          // the check box itself: a click on its box toggles Save ID, like the "Save ID" label next to it
          Object.assign(this.button(null, 0, 0, () => { saveId = !saveId; }), {
            rect: () => ({ x: cx, y: cy, w: chk.rb[0] - chk.lt[0], h: chk.rb[1] - chk.lt[1] }), draw() {}, frames: () => [], update() {},
          }),
        ],
        onEnter: submit,
        drawFront: (ctx) => {
          const img = this.assets.image(saveId ? chk.checked : chk.unchecked);
          if (img) ctx.drawImage(feather(img), cx, cy);
        },
      };
      this.assets.preload([chk.checked, chk.unchecked]);
      this.setScreen(layer, this.L.CameraPos.Title);
      this.assets.preload([...layer.sprites.flatMap((s) => s.frames()), ...layer.buttons.flatMap((b) => b.frames())]).then(() => setTimeout(() => (id.value ? pw : id).focus(), 300));
    });
  }

  /** The login check, then the world / channel step. Past it the Classic screens are not built yet. */
  async session({ user, password, server }) {   // resolves the entered character, or nothing (back to the title)
    this.server = server;
    this.s = new LoginSession(wsTransport(bridgeUrl(server, 8484)));
    await this.s.ready();
    let res = await this.s.login(user, password);
    // Classic has no terms-of-service step: the server's request is simply accepted
    while (!res.ok && res.reason === 23) res = await this.s.acceptTos();
    if (!res.ok) {
      const n = LOGIN_NOTICE[res.reason] ?? NOTICE.UNKNOWN;
      await this.notice(res.reason === 2 ? 16 : n);
      return;
    }
    let account = res.account;
    if (account.gender === 10) account = (await this.s.setGender(0)).account; // nor a gender step
    if (account.pinMode === 0) { await this.notice('This account has to register a PIN, which the Classic screens do not have yet.', 'info'); return; }
    this.account = account;
    this.worlds = await this.s.worlds();
    for (;;) {
      const pick = await this.serverSelect();
      if (!pick) return;
      const res = await this.charSelect(pick.world, pick.world.channels[pick.channel]);
      if (res) return res;   // null: Back, to the worlds
    }
  }

  /** ?demo=server: the world / channel step with made-up worlds, to look at it without a game server. */
  async demoServerSelect() {
    const chans = (n) => Array.from({ length: n }, (_, i) => ({ load: (i * 97 + 20) % 700 }));
    this.worlds = [{ id: 0, name: 'Scania', channels: chans(20) }, { id: 1, name: 'Bera', channels: chans(20) }, { id: 80, name: 'Classic', channels: chans(12) }];
    this.camera = [...this.L.CameraPos.ServerSelect];
    try {
      const pick = await this.serverSelect();
      console.log('picked', pick && [pick.world.name, pick.channel]);
    } catch (e) { console.error('demo server select failed', e); }
  }

  /**
   * ServerSelect: the worlds in a row on the ropes above the scroll; picking one unrolls the scroll and its channels
   * (BtChannel, the load gauge) appear on the paper. Resolves { world, channel }, or null for Back.
   */
  serverSelect() {
    const SS = this.L.ServerSelect, LS = this.L.LoginStart;
    return new Promise((resolve) => {
      this.clearFields();
      this.camTarget = this.L.CameraPos.ServerSelect;
      // The step's own coordinates sit in a space shifted onto the canvas (SHIFT; the title's is another one); the left page's
      // banner and Back button are plain screen coordinates. Fitted against the real client's server select screen.
      const SHIFT = { x: 283, y: -30 }, PLANK = { x: 283, y: -32 };
      const at = (v, d = SHIFT) => [v[0] + d.x, v[1] + d.y];
      const [wx, wy] = at(SS['vector:worldlist_lt'], PLANK), [chx, chy] = at(SS['vector:channellist_lt']), [lx, ly] = at(SS['vector:channellist_label']);
      const COLS_W = 6, COLS_C = 8;
      let world = null, channel = -1, pending = false, panel = null, shown = [];
      const rolledUp = () => {
        const s = new WzSprite(SS['animation:channellist_collapsed'], SHIFT.x, SHIFT.y, { loop: false });
        s.anim.i = s.anim.frames.length - 1; s.anim.done = true;
        return s;
      };
      panel = rolledUp();
      const opened = () => !!world && panel.anim.done;
      const go = () => { if (opened() && channel >= 0) resolve({ world, channel }); };
      const channelBtn = (i) => {
        const c = world.channels[i];
        const b = this.button({ normal: SS.BtChannel.normal, mouseOver: SS.BtChannel.mouseOver, pressed: SS.BtChannel.pressed, disabled: SS.BtChannel.disabled },
          chx + (i % COLS_C) * SS.channelmargin_x + 33, chy + Math.floor(i / COLS_C) * SS.channelmargin_y + 15, () => {
            if (channel === i && performance.now() - (b.lastClick || 0) < 400) go();
            channel = i; b.lastClick = performance.now();
          });
        b.enabled = !!c; b.users = c?.load || 0;
        return b;
      };
      const openWorld = (w) => {
        if (world !== w) { // up to three rows of channels fit the shorter scroll, which stays clear of the Back button
        const art = w.channels.length <= COLS_C * 3 ? 'animation:channellist_expanded_short' : 'animation:channellist_expanded';
        panel = new WzSprite(SS[art], SHIFT.x, SHIFT.y, { loop: false }); sfx.play('UI/RollDown'); }
        world = w; channel = -1;
        shown = Array.from({ length: Math.max(w.channels.length, 1) }, (_, i) => channelBtn(i));
        this.assets.preload([...panel.frames(), ...shown.flatMap((b) => b.frames())]).then(() => this.hover());
      };
      const clickWorld = async (w, btn) => {
        if (pending) return;
        pending = true;
        let status = 0;
        try { if (this.s) ({ status } = await this.s.serverStatus(w.id)); } catch (e) { console.error(e); } finally { pending = false; }
        if (status === 2) { await this.notice(WORLD_FULL, 'info'); return; }
        if (status === 1) await this.notice(WORLD_BUSY, 'info');
        for (const x of worldBtns) x.enabled = true;
        btn.enabled = false; // the picked world stays pressed
        openWorld(w);
      };
      // Windia is the only world: the server's first one, in Classic's Windia plank and header
      const worldBtns = this.worlds.slice(0, 1).map((w, i) => {
        const b = this.button(SS.BtWorld[WINDIA], wx + (i % COLS_W) * SS.worldmargin_x, wy + Math.floor(i / COLS_W) * SS.worldmargin_y, () => clickWorld(w, b));
        b.world = w;
        return b;
      });
      const back = this.button(LS.BtPrev, ...LS.BtPrev.pos, () => { if (!pending) resolve(null); });
      const select = this.button(SS['button:selectchannel'], SHIFT.x, SHIFT.y, go);
      const banner = new WzSprite(LS.StepBanner.ServerSelect, ...LS.StepBanner.pos);
      const gauge = SS.BtChannel;
      // the rail the scroll and the world tags hang from (its top bar is cut off by the book's edge) (the map has it too, off to the side): top-left on the canvas
      let rail = null;
      this.assets.json('Map/Obj/obj_login.img').then((set) => { rail = set?.WorldSelect?.signboard?.[0]?.[0]; return rail && this.assets.preload([rail]); });
      const layer = {
        // the scroll goes under the buttons: a sprite that follows `panel`, which is replaced when a world opens
        sprites: [{ frames: () => [], update: () => {}, draw: (ctx, assets) => { const img = rail && assets.image(rail); if (img) ctx.drawImage(img, 356, 39); } },
          { frames: () => [], update: (ms) => { panel.update(ms); select.enabled = channel >= 0; }, draw: (ctx, assets) => panel.draw(ctx, assets) }, banner],
        get buttons() { return opened() ? [...worldBtns, back, ...shown, select] : [...worldBtns, back]; },
        onEscape: () => { if (!pending) resolve(null); },
        onEnter: go,
        drawFront: (ctx) => {
          if (!opened()) return;
          const label = this.assets.image(SS.WorldLabel[WINDIA]);
          if (label) ctx.drawImage(label, lx, ly);
          const sel = shown[channel];
          if (sel) { const m = this.assets.image(SS['layer:channelSelected']); if (m) ctx.drawImage(m, sel.x - 33 - 4, sel.y - 15 - 6); }
          const dis = this.assets.image(gauge.gaugeDisable), ena = this.assets.image(gauge.gaugeEnable), cov = this.assets.image(gauge.gaugeCover);
          shown.forEach((b, i) => {
            if (!b.enabled) return;
            const x = b.x - 33, y = b.y - 15;
            if (dis) ctx.drawImage(dis, x + gauge.channelGauge[0], y + gauge.channelGauge[1]);
            const w = ena ? Math.max(4, Math.round(ena.width * Math.min(14, Math.floor(b.users / 60) + 1) / 14)) : 0;
            if (ena) ctx.drawImage(ena, 0, 0, w, ena.height, x + gauge.channelGauge[0], y + gauge.channelGauge[1], w, ena.height);
            if (cov) ctx.drawImage(cov, x + gauge.channelGauge[0], y + gauge.channelGauge[1]);
            uiText(ctx, `Ch. ${i + 1}`, x + 6, y + 2, { color: '#fff', outline: '#3a2200' });
          });
        },
      };
      banner.fixed = back.fixed = true;
      this.setScreen(layer, this.L.CameraPos.ServerSelect);
      this.assets.preload([...banner.frames(), ...panel.frames(), ...worldBtns.flatMap((b) => b.frames()), ...back.frames(), ...select.frames(),
        ...new WzSprite(SS['animation:channellist_expanded']).frames(), ...new WzSprite(SS['animation:channellist_expanded_short']).frames(), ...Object.values(SS.WorldLabel).filter((n) => n?._canvas), SS['layer:channelSelected'],
        gauge.gaugeCover, gauge.gaugeEnable, gauge.gaugeDisable]).then(() => this.hover());
    });
  }

  /** ?demo=char: the character step with two made-up characters. */
  async demoCharSelect() {
    const mk = (id, name, job, hair) => ({ stats: { id, name, level: 30 + id, job, str: 40, dex: 30, int: 4, luk: 4 }, look: { skin: 0, face: 20000, hair, gender: 0, equips: {} } });
    const list = { chars: [mk(1, 'Windy', 100, 30000), mk(2, 'Breeze', 200, 30020)], slots: 3, picFlag: 2 };
    this.camera = [...this.L.CameraPos.CharSelect];
    try { await this.charSelect({ id: 0, name: 'Windia', channels: [{ id: 0, name: 'Ch. 1' }] }, { id: 0 }, list); } catch (e) { console.error('demo char select failed', e); }
  }

  /**
   * CharSelect: up to three characters stand in a row on the page, the selected one walks and gets a name tag in the
   * selected colour and a stat board; Select / New / Delete hang on the signboard. Resolves the entered character,
   * or null for Back. (No paging yet, so only the first three; New and Delete wait for their screens.)
   */
  async charSelect(world, channel, known = null) {
    for (let res = await this.charSelectOnce(world, channel, known); ; res = await this.charSelectOnce(world, channel)) {
      if (!res?.again) return res;   // a new character was made: show the list again
    }
  }

  async charSelectOnce(world, channel, known = null) {
    const CS = this.L.CharSelect, LS = this.L.LoginStart;
    const list = known || await this.s.chars(world.id, channel.id);
    if (list.full) { await this.notice(WORLD_FULL, 'info'); return null; }
    if (list.status) { await this.notice(LOGIN_NOTICE[list.status] ?? NOTICE.UNKNOWN); return null; }
    const chars = list.chars.slice(0, 3);
    const looks = await Promise.all(chars.map(async (c) => {
      const cl = new CharacterLook(this.assets, { skin: c.look.skin, face: c.look.face, hair: c.look.hair, gender: c.look.gender, equips: lookEquipIds(c.look) });
      await cl.load();
      await this.assets.preload(lookCanvases(cl, [cl.standAction(), cl.walkAction()]));
      return cl;
    }));
    return new Promise((resolve) => {
      this.clearFields();
      this.camTarget = this.L.CameraPos.CharSelect;
      const SHIFT = { x: 283, y: 89 };   // fitted: all three buttons' art lines up with the signboard under this shift
      const at = (v) => [v[0] + SHIFT.x, v[1] + SHIFT.y];
      const feet = [0, 1, 2].map((i) => at(CS[`vector:character${i}`]));
      const lastKey = `maple.lastchar.${world.id}`;
      let sel = chars.findIndex((c) => String(c.stats.id) === store.get(lastKey)), busy = false;
      if (sel < 0 && chars.length) sel = 0;
      const anim = chars.map(() => ({ frame: 0, t: 0 }));
      let board = null;
      const openBoard = () => {
        board = sel >= 0 ? new WzSprite(CS.Statboard.open, 0, 0, { loop: false }) : null;
        if (board) this.assets.preload(board.frames());
      };
      const choose = (i) => { sfx.play('UI/CharSelect'); if (i === sel) return; sel = i; openBoard(); refresh(); };
      const enter = async () => {
        if (sel < 0 || busy) return;
        busy = true;
        try {
          const c = chars[sel];
          if (list.picFlag === 0 || list.picFlag === 1) { await this.notice('This account uses a PIC, which the Classic screens do not have yet.', 'info'); return; }
          if (!this.s) { await this.notice('Demo: this would enter the game.', 'info'); return; }
          const res = await this.s.selectChar(c.stats.id, '');
          if (res.wrongPic) { await this.notice(NOTICE.PIC_WRONG); return; }
          if (res.code !== undefined) { await this.notice(LOGIN_NOTICE[res.code] ?? NOTICE.UNKNOWN); return; }
          sfx.play('Game/GameIn');
          store.set(lastKey, String(c.stats.id));
          this.s.close();
          resolve({ server: this.server, charId: c.stats.id, port: res.port, cafe: res.cafe, world: world.id, channel: channel.id, channels: world.channels.length, channelNames: world.channels.map((ch) => ch.name), stats: c.stats, look: c.look, gm: !!this.account?.gm, admin: this.account?.admin || 0, created: this.account?.created || 0, slots: list.slots, charCount: list.chars.length });
        } catch (e) { console.error(e); await this.notice(NOTICE.CANT_CONNECT); } finally { busy = false; }
      };
      const btnSelect = new FeatherButton(CS['button:select'], SHIFT.x, SHIFT.y, enter);
      const create = async () => {
        if (busy) return;
        if (list.chars.length >= list.slots) { await this.notice('insufficientCharacterSlot'); return; }
        busy = true;
        try { if (await this.newChar(world, channel)) resolve({ again: true }); else this.setScreen(layer, this.L.CameraPos.CharSelect), (this.camTarget = this.L.CameraPos.CharSelect); } finally { busy = false; }
      };
      const btnNew = new FeatherButton(CS['button:new'], SHIFT.x, SHIFT.y, create);
      // DELETE_CHAR_RESPONSE state -> Classic's own message
      const DELETE_FAIL = { 0x14: 'incorrectPIC', 0x16: 'cannotDeleteGuildmaster', 0x1D: 'cannotDeleteInFamily', 0x1A: 'The character is going through a world transfer and cannot be deleted.' };
      const remove = async () => {
        if (sel < 0 || busy) return;
        if (list.picFlag === 0 || list.picFlag === 1) { await this.notice('This account uses a PIC, which the Classic screens do not have yet.', 'info'); return; }
        busy = true;
        try {
          const c = chars[sel];
          if (!(await this.notice('confirmDeleteCharacterPermanently', 'info', true))) return;
          if (!this.s) { await this.notice('Demo: this would delete the character.', 'info'); return; }
          const state = await this.s.deleteChar(c.stats.id, '');
          if (state !== 0) { await this.notice(DELETE_FAIL[state] ?? 'cannotProcessRequest', 'error'); return; }
          if (store.get(lastKey) === String(c.stats.id)) store.set(lastKey, '');
          resolve({ again: true });   // the list again, without it
        } catch (e) { console.error(e); await this.notice(NOTICE.CANT_CONNECT); } finally { busy = false; }
      };
      const btnDelete = new FeatherButton(CS['button:delete'], SHIFT.x, SHIFT.y, remove);
      const back = this.button(LS.BtPrev, ...LS.BtPrev.pos, () => { if (!busy) resolve(null); });
      const banner = new WzSprite(LS.StepBanner.CharSelect, ...LS.StepBanner.pos);
      const refresh = () => { btnSelect.enabled = btnDelete.enabled = sel >= 0; };
      refresh(); openBoard();
      const tag = (ctx, text, x, y, selected) => {
        const T = CS.NameTag[selected ? 'selected' : 'normal'];
        ctx.save(); ctx.font = '12px Arial'; const tw = Math.ceil(ctx.measureText(text).width); ctx.restore();
        const w = tw < 41 ? 58 : tw + 18, left = Math.round(x - w / 2), top = y + CS.NameTag['vector:nametag_offset'][1];
        const l = this.assets.image(T.left), m = this.assets.image(T.mid), r = this.assets.image(T.right);
        if (l && m && r) {
          ctx.drawImage(l, left, top);
          for (let mx = l.width; mx < w - r.width; mx += m.width) ctx.drawImage(m, left + mx, top);
          ctx.drawImage(r, left + w - r.width, top);
        }
        uiText(ctx, text, left + Math.floor((w - tw) / 2) - 1, top + Math.round((l?.height ?? 20) / 2 - 6.7), { color: selected ? '#fff' : '#999999' });
      };
      const layer = {
        sprites: [banner, { frames: () => [], update: (ms) => { board?.update(ms); advanceLooks(looks, anim, sel, ms); }, draw: () => {} }],
        buttons: [btnSelect, btnNew, btnDelete, back],
        onEnter: enter,
        onEscape: () => { if (!busy) resolve(null); },
        onPointer: (mx, my) => {
          if (busy) return;
          for (let i = 0; i < chars.length; i++) {
            if (!hitLook(looks[i], anim[i], feet[i][0], feet[i][1], mx, my)) continue;
            if (sel === i && performance.now() - (this.lastCharClick || 0) < 400) enter();
            choose(i); this.lastCharClick = performance.now();
            return;
          }
        },
        drawFront: (ctx) => {
          chars.forEach((c, i) => {
            const [x, y] = feet[i], a = anim[i];
            drawParts(ctx, this.assets, looks[i].compose(a.act || looks[i].standAction(), a.frame), x, y, CHAR_FACING_RIGHT);
            tag(ctx, c.stats.name, x, y + 2, i === sel);
          });
          if (sel >= 0 && board) {
            const [bx, by] = [feet[sel][0] + CS.Statboard['vector:statboard_offset'][0], feet[sel][1] + CS.Statboard['vector:statboard_offset'][1]];
            board.x = bx; board.y = by; board.draw(ctx, this.assets);
            if (board.anim.done) {
              const S = CS.Statboard, st = chars[sel].stats;
              const info = this.assets.image(S['canvas:charInfo']);   // the labels, 31px in and 35 down
              if (info) ctx.drawImage(info, bx + 31, by + 35);
              // the stat board's vectors are the centres of its value cells
              const row = (k, text) => uiText(ctx, String(text), bx + S[`vector:statboard_${k}`][0], by + S[`vector:statboard_${k}`][1] + 5, { color: '#4d3b2e', align: 'center', base: 'middle', size: 16 });
              row('job', jobName(st.job)); row('level', st.level); row('str', st.str); row('dex', st.dex); row('int', st.int); row('luk', st.luk);
            }
          }
        },
      };
      banner.fixed = back.fixed = true;
      this.setScreen(layer, this.L.CameraPos.CharSelect);
      this.assets.preload([...banner.frames(), ...back.frames(), ...btnSelect.frames(), ...btnNew.frames(), ...btnDelete.frames(), CS.Statboard['canvas:charInfo'],
        ...Object.values(CS.NameTag.normal).filter((n) => n?._canvas), ...Object.values(CS.NameTag.selected).filter((n) => n?._canvas)]).then(() => this.hover());
    });
  }

  /** 4-12 letters and digits, fewer than four I / l in all, and no forbidden or curse word (a curse entry up to its ','). */
  async nameAllowed(name) {
    if (!/^[a-zA-Z0-9]{4,12}$/.test(name) || (name.match(/[Il]/g) || []).length >= 4) return false;
    this.badWords ??= await Promise.all(['Etc/ForbiddenName.img', 'Etc/Curse.img'].map((p) => this.assets.json(p)))
      .then((lists) => lists.flatMap((l) => Object.values(l || {})).filter((w) => typeof w === 'string' && w).map((w) => w.split(',')[0].toLowerCase()).filter(Boolean));
    const low = name.toLowerCase();
    return !this.badWords.some((w) => low.includes(w));
  }

  /**
   * NewChar: the customize panel opens beside the avatar, nine rows (gender, face, hair, hair colour, skin, top, bottom,
   * shoes, weapon) step through Etc/MakeCharInfo.img; the name goes in the box (Check name tests it); OK creates an
   * Explorer. Resolves the new character, or null on Cancel.
   */
  async newChar(world, channel) {
    const NC = this.L.NewChar, CU = NC.customize, ST = NC.stat, LS = this.L.LoginStart;
    const [mci, eqp] = await Promise.all([this.assets.json('Etc/MakeCharInfo.img'), this.assets.json('String/Eqp.img')]);
    const table = (g) => mci?.Info?.[`Char${g ? 'Female' : 'Male'}`];
    if (!table(0) || !table(1)) { await this.notice('Etc/MakeCharInfo.img is missing.', 'info'); return null; }
    // lists[gender][row]: option ids, rotated so the current one is first; row 8 is the gender itself
    const lists = [0, 1].map((g) => Array.from({ length: 9 }, (_, r) => (r === 8 ? [g] : Object.values(table(g)[r] || {}))));
    let gender = this.account?.gender === 1 ? 1 : 0;
    for (const l of lists[gender]) if (l.length > 1) l.push(...l.splice(0, Math.floor(Math.random() * l.length)));
    const value = (r) => lists[gender][r][0];
    const E = eqp?.Eqp || eqp || {};
    const itemName = (id) => { for (const c of ['Face', 'Coat', 'Longcoat', 'Pants', 'Shoes', 'Weapon', 'Hair']) if (E[c]?.[id]?.name) return E[c][id].name; return ''; };
    const optionName = (r) => {
      if (r === 8) return gender ? 'Female' : 'Male';
      const id = value(r);
      if (r >= 1 && r <= 3) return mci?.Name?.[`Char${gender ? 'Female' : 'Male'}`]?.[r]?.[id] ?? (r === 1 ? itemName(id) : '');
      return itemName(id);
    };
    // MakeCharInfo's rows: 0 face, 1 hair, 2 hair colour, 3 skin, 4-7 equips; the panel lists gender first, then face ...
    const PANEL = ['gender', 'face', 'hairstyle', 'haircolor', 'skincolor', 'top', 'bottom', 'shoes', 'weapon'];
    const rowOf = { gender: 8, face: 0, hairstyle: 1, haircolor: 2, skincolor: 3, top: 4, bottom: 5, shoes: 6, weapon: 7 };
    const SHIFT = { x: 283, y: 1 }, at = (v) => [v[0] + SHIFT.x, v[1] + SHIFT.y];
    let look = null, build = 0;
    const rebuild = async () => {
      const n = ++build;
      const l = new CharacterLook(this.assets, { skin: value(3), face: value(0), hair: value(1) + value(2), gender, equips: [value(4), value(5), value(6), value(7)] });
      await l.load();
      await this.assets.preload(lookCanvases(l, ['stand1']));
      if (n === build) look = l;
    };
    await rebuild();
    return new Promise((resolve) => {
      this.clearFields();
      this.camTarget = this.L.CameraPos.NewChar;
      const [ex, ey] = at(NC['edit:edit_name'].lt);
      const nameBox = this.field(ex, ey - 2, 180, 24, { max: 12, color: '#fff', font: '14px Arial' });
      let active = 0, busy = false, checked = '';
      const STATS = ['str', 'dex', 'int', 'luk'], BASE = 4, POOL = 9;   // every stat starts at 4 with 9 points to spend, as the server gives a new Explorer
      const pts = [0, 0, 0, 0];
      const left = () => POOL - pts.reduce((a, b) => a + b, 0);
      const check = async () => {
        const n = nameBox.value;
        if (!(await this.nameAllowed(n))) { await this.notice('cannotUseThisName'); nameBox.focus(); return false; }
        if (!this.s) { checked = n; return this.notice('availableName', 'info', true); }
        const r = await this.s.checkName(n);
        if (r !== 0) { await this.notice(r === 1 ? 'alreadyUsedName' : r === 2 ? 'cannotUseThisName' : NOTICE.UNKNOWN); nameBox.focus(); return false; }
        checked = n;
        return this.notice('availableName', 'info', true);   // "available - create a character?"
      };
      const done = (v) => { this.clearFields(); resolve(v); };
      const ok = async () => {
        if (busy) return;
        busy = true;
        try {
          if (nameBox.value !== checked && !(await check())) return;
          if (!this.s) { await this.notice('Demo: this would create the character.', 'info'); return; }
          const c = await this.s.createChar({ name: checked, job: 1, face: value(0), hair: value(1), hairColor: value(2), skin: value(3), top: value(4), bottom: value(5), shoes: value(6), weapon: value(7), gender, ap: pts });
          if (!c) { await this.notice(NOTICE.UNKNOWN); return; }
          done(c);
        } catch (e) { console.error(e); await this.notice(NOTICE.CANT_CONNECT); } finally { busy = false; }
      };
      const arrows = [];
      PANEL.forEach((k, i) => {
        const r = rowOf[k];
        const step = (d) => {
          active = i;
          if (r === 8) gender = 1 - gender;
          else { const l = lists[gender][r]; if (l.length < 2) return; if (d > 0) l.push(l.shift()); else l.unshift(l.pop()); }
          rebuild();
        };
        for (const [dir, d] of [['prev', -1], ['next', 1]]) arrows.push(this.button(CU[`button:${k}_${dir}`], SHIFT.x, SHIFT.y, () => step(d)));
      });
      STATS.forEach((k, i) => {
        arrows.push(this.button(ST[`button:${k}_prev`], SHIFT.x, SHIFT.y, () => { if (pts[i] > 0) pts[i]--; }),
          this.button(ST[`button:${k}_next`], SHIFT.x, SHIFT.y, () => { if (left() > 0) pts[i]++; }));
      });
      const btnOk = new FeatherButton(NC['button:ok'], SHIFT.x, SHIFT.y, ok);
      const btnCancel = new FeatherButton(NC['button:cancel'], SHIFT.x, SHIFT.y, () => { if (!busy) done(null); });
      const btnCheck = new FeatherButton(NC['button:check_name'], SHIFT.x, SHIFT.y, ok);   // checking a free name asks to create the character, so Check carries on to the same place as OK
      const back = this.button(LS.BtPrev, ...LS.BtPrev.pos, () => { if (!busy) done(null); });
      const banner = new WzSprite(LS.StepBanner.NewChar, ...LS.StepBanner.pos);
      const panel = new WzSprite(CU.animOpen, ...at(NC['vector:customize']), { loop: false });
      const rowSprites = PANEL.map((k) => [new WzSprite(CU[`canvas:${k}`], SHIFT.x, SHIFT.y), new WzSprite(CU[`canvas:${k}_selected`], SHIFT.x, SHIFT.y)]);
      const stat = new WzSprite(ST['canvas:statback'], SHIFT.x, SHIFT.y);
      const layer = {
        sprites: [banner, { frames: () => [], update: (ms) => panel.update(ms), draw: () => {} }, panel, stat,
          // the rows go under the arrows, once the panel is open
          { frames: () => [], update: () => {}, draw: (ctx) => { if (panel.anim.done) rowSprites.forEach(([a, b], i) => (i === active ? b : a).draw(ctx, this.assets)); } }],
        buttons: [...arrows, btnOk, btnCancel, btnCheck, back],
        onEnter: ok,
        onEscape: () => { if (!busy) done(null); },
        drawFront: (ctx) => {
          if (look) { const [x, y] = at(NC['vector:avatar_pos']); drawParts(ctx, this.assets, look.compose('stand1', 0), x, y, CHAR_FACING_RIGHT); }
          if (panel.anim.done) {
            PANEL.forEach((k, i) => { const [tx, ty] = at(CU[`vector:${k}_text`]); uiText(ctx, optionName(rowOf[k]), tx, ty, { color: '#4d3b2e', align: 'center', size: 12 }); });
          }
          STATS.forEach((k, i) => { const [tx, ty] = at(ST[`vector:${k}_text`]); uiText(ctx, String(BASE + pts[i]), tx, ty, { color: '#4d3b2e', align: 'center', size: 12 }); });
          const [ax, ay] = at(ST['vector:ap_text']);
          uiText(ctx, String(left()), ax, ay, { color: '#4d3b2e', align: 'center', size: 14, bold: true });
        },
      };
      banner.fixed = back.fixed = true;
      this.setScreen(layer, this.L.CameraPos.NewChar);
      this.assets.preload([...banner.frames(), ...back.frames(), ...panel.frames(), ...stat.frames(), ...arrows.flatMap((b) => b.frames()),
        ...btnOk.frames(), ...btnCancel.frames(), ...btnCheck.frames(), ...rowSprites.flat().flatMap((x) => x.frames())]).then(() => { this.hover(); setTimeout(() => nameBox.focus(), 300); });
    });
  }
}
