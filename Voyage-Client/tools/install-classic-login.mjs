#!/usr/bin/env node
/**
 * Installs MapleStory Classic World's login art beside the v83 art in an assets folder (never over it):
 *   UI/Login.img.json      -> UI/ClassicLogin.img.json        (its images stay in UI/_Canvas/Login.img/)
 *   UI/MapLogin.img.json   -> UI/ClassicMapLogin.img.json     (images in UI/_Canvas/MapLogin.img/)
 *   the Map/Back, Map/Obj and Map/Tile sets that scene uses, when the assets folder lacks them
 *   Sound/BgmUI.img/TitleClassic.mp3 and its entry in Sound/BgmUI.img.json
 *
 * Run it on the output of Voyage-Wz-Extractor's client mode, so it can be repeated after every Classic patch:
 *   node tools/install-classic-login.mjs <extracted-dir> <assets-dir>
 */
import fs from 'node:fs';
import path from 'node:path';

const [src, dst] = process.argv.slice(2);
if (!src || !dst) { console.error('usage: install-classic-login.mjs <extracted-dir> <assets-dir>'); process.exit(2); }

const rd = (p) => JSON.parse(fs.readFileSync(p, 'utf8'));
let copied = 0;
function copyTree(from, to) {
  if (!fs.existsSync(from)) return;
  fs.mkdirSync(to, { recursive: true });
  for (const e of fs.readdirSync(from, { withFileTypes: true })) {
    const f = path.join(from, e.name), t = path.join(to, e.name);
    if (e.isDirectory()) copyTree(f, t); else { fs.copyFileSync(f, t); copied++; }
  }
}
function copyFile(from, to) {
  if (!fs.existsSync(from)) throw new Error(`missing in the extracted data: ${from}`);
  fs.mkdirSync(path.dirname(to), { recursive: true });
  fs.copyFileSync(from, to); copied++;
}

// 1. the login UI and its scene (replaced on every run, so a patch's changes arrive)
copyFile(path.join(src, 'UI/Login.img.json'), path.join(dst, 'UI/ClassicLogin.img.json'));
copyFile(path.join(src, 'UI/MapLogin.img.json'), path.join(dst, 'UI/ClassicMapLogin.img.json'));
copyTree(path.join(src, 'UI/_Canvas/Login.img'), path.join(dst, 'UI/_Canvas/Login.img'));
copyTree(path.join(src, 'UI/_Canvas/MapLogin.img'), path.join(dst, 'UI/_Canvas/MapLogin.img'));

// 2. the Map sets the scene draws, added only when the assets folder does not have them
const scene = rd(path.join(src, 'UI/MapLogin.img.json'));
const need = { Back: new Set(), Obj: new Set(), Tile: new Set() };
for (const l of Object.values(scene)) {
  if (!l || typeof l !== 'object') continue;
  if (l.info?.tS) need.Tile.add(l.info.tS);
  for (const o of Object.values(l.obj || {})) if (o?.oS) need.Obj.add(o.oS);
}
for (const b of Object.values(scene.back || {})) if (b?.bS) need.Back.add(b.bS);
for (const [dir, names] of Object.entries(need)) {
  for (const name of names) {
    const has = fs.existsSync(path.join(dst, 'Map', dir, `${name}.img.json`));
    if (has) continue;
    copyFile(path.join(src, 'Map', dir, `${name}.img.json`), path.join(dst, 'Map', dir, `${name}.img.json`));
    copyTree(path.join(src, 'Map', dir, `${name}.img`), path.join(dst, 'Map', dir, `${name}.img`));
    copyTree(path.join(src, 'Map', dir, '_Canvas', `${name}.img`), path.join(dst, 'Map', dir, '_Canvas', `${name}.img`));
    console.log(`added Map/${dir}/${name}`);
  }
}

// 3. the Classic title music
const bgmFile = path.join(dst, 'Sound/BgmUI.img.json');
const bgm = rd(bgmFile), cbgm = rd(path.join(src, 'Sound/BgmUI.img.json'));
if (!cbgm.TitleClassic) throw new Error('Sound/BgmUI.img.json has no TitleClassic in the extracted data');
copyFile(path.join(src, 'Sound/BgmUI.img/TitleClassic.mp3'), path.join(dst, 'Sound/BgmUI.img/TitleClassic.mp3'));
bgm.TitleClassic = cbgm.TitleClassic;
if (Array.isArray(bgm._order) && !bgm._order.includes('TitleClassic')) bgm._order.push('TitleClassic');
fs.writeFileSync(bgmFile, JSON.stringify(bgm));

console.log(`installed Classic login art into ${dst} (${copied} files)`);
