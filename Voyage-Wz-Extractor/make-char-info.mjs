/**
 * Classic lists the creation choices per job and gender by name (Etc/MakeCharInfo.img: 0/male/face, hair with colours,
 * shirt, pants, shoes, weapon, and skin ids in 0/info). The client and the server read the older numbered rows, so this
 * adds them beside Classic's own: Info/CharMale and Info/CharFemale with 0 face, 1 hair, 2 hair colour, 3 skin,
 * 4 top, 5 bottom, 6 shoes, 7 weapon.
 */
import fs from 'node:fs';
import path from 'node:path';

export function convertMakeCharInfo(etcDir) {
  const file = path.join(etcDir, 'MakeCharInfo.img.json');
  if (!fs.existsSync(file)) return false;
  const j = JSON.parse(fs.readFileSync(file, 'utf8'));
  const explorer = j['0'];
  if (!explorer || j.Info) return false;
  const rows = (t) => {
    const vals = (o) => Object.entries(o || {}).filter(([k]) => k !== 'color').map(([, v]) => v);
    const colors = t.hair?.color || {};
    const lowest = (h) => { const c = Object.values(colors[h] || {}); return c.length ? Math.min(...c) : h; };
    const first = Object.values(Object.values(colors)[0] || { 0: 0 });
    const low = Math.min(...first);
    const list = (a) => Object.fromEntries(a.map((v, i) => [String(i), v]));
    return {
      0: list(vals(t.face)), 1: list(vals(t.hair).map(lowest)), 2: list(first.map((id) => id - low)),
      3: list(Object.values(explorer.info?.skin || { 0: { id: 12000 } }).map((s) => s.id - 12000)),
      4: list(vals(t.shirt)), 5: list(vals(t.pants)), 6: list(vals(t.shoes)), 7: list(vals(t.weapon)),
    };
  };
  j.Info = { CharMale: rows(explorer.male), CharFemale: rows(explorer.female) };
  fs.writeFileSync(file, JSON.stringify(j));
  return true;
}
