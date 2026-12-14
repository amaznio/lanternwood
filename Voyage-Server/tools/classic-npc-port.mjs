// Ports v83 NPC scripts and shops to the Classic NPCs of the same name.
//   node tools/classic-npc-port.mjs <shops.json> <shopitems.json> [classic assets] [v83 assets]
// shops.json / shopitems.json are the v83 `shops` and `shopitems` tables as JSON arrays (see the SQL header it writes).
// Writes scripts/npc/<classic npc id>.js (the v83 script with its map ids turned into Classic's, same-name maps) and
// database/classic-shops.sql. A script that warps to a map Classic lacks is left out and listed.
import fs from 'fs';
const [, , shopsFile, itemsFile, classicDir = '../voyage-assets-classic', v83Dir = '../voyage-assets'] = process.argv;
const J = (p) => JSON.parse(fs.readFileSync(p, 'utf8'));
const flat = (o) => { const r = {}; for (const reg of Object.values(o)) for (const [id, m] of Object.entries(reg || {})) if (m && typeof m === 'object') r[+id] = m; return r; };

// Classic NPCs placed on maps
const used = new Map(), mapsDir = `${classicDir}/Map/Map/`;
for (const sub of fs.readdirSync(mapsDir)) {
  if (!sub.startsWith('Map')) continue;
  for (const file of fs.readdirSync(mapsDir + sub)) {
    if (!file.endsWith('.img.json')) continue;
    for (const l of Object.values(J(mapsDir + sub + '/' + file).life || {})) if (l.type === 'n') used.set(+l.id, true);
  }
}
const cs = J(`${classicDir}/String/Npc.img.json`), vs = J(`${v83Dir}/String/Npc.img.json`);
const vByName = {};
for (const [id, n] of Object.entries(vs)) (vByName[(n.name || '').toLowerCase()] ??= []).push(+id);

// maps by street + name
const vm = flat(J(`${v83Dir}/String/Map.img.json`)), cm = flat(J(`${classicDir}/String/Map.img.json`));
const mkey = (m) => `${m.streetName || ''}|${m.mapName || ''}`.toLowerCase();
const cByKey = new Map(Object.entries(cm).map(([id, m]) => [mkey(m), +id]));
const mapTo = {};
for (const [id, m] of Object.entries(vm)) if (cByKey.has(mkey(m))) mapTo[id] = cByKey.get(mkey(m));

// items Classic has
const items = new Set();
const walk = (o) => { for (const [k, v] of Object.entries(o)) { if (/^\d{7}$/.test(k) && v && typeof v === 'object' && 'name' in v) items.add(+k); else if (v && typeof v === 'object') walk(v); } };
for (const n of ['Consume', 'Etc', 'Eqp', 'Ins', 'Cash', 'Pet']) walk(J(`${classicDir}/String/${n}.img.json`));

const shops = J(shopsFile), shopItems = J(itemsFile);
const scripts = new Set(fs.readdirSync('scripts/npc').map((x) => x.replace('.js', '')));
let wrote = 0; const blocked = [], skipped = [], sql = [];
for (const id of [...used.keys()].sort((a, b) => a - b)) {
  const name = (cs[id]?.name || '').toLowerCase();
  const cand = vByName[name] || [];
  if (!cand.length || id < 100) continue;   // tutorial NPCs (1..20) run on Classic's quest data
  // script: the first same-name v83 NPC that has one
  const sid = cand.find((c) => scripts.has(String(c)));
  const own = `scripts/npc/${id}.js`;
  if (sid && !fs.existsSync(own)) {
    let src = fs.readFileSync(`scripts/npc/${sid}.js`, 'utf8'), bad = [];
    src = src.replace(/\b\d{8,9}\b/g, (x) => { if (+x < 10000) return x; if (mapTo[x] !== undefined) return String(mapTo[x]); if (cm[+x]) return x; bad.push(x); return x; });
    if (bad.length) blocked.push(`${id} ${cs[id]?.name} (v83 ${sid}): ${[...new Set(bad)].join(',')}`);
    else { fs.writeFileSync(own, `// Classic NPC ${id} ${cs[id]?.name}: ported from v83 NPC ${sid} (map ids turned into Classic's)\n${src}`); wrote++; }
  }
  // shop: the first same-name v83 NPC that has one
  const shop = shops.find((s) => cand.includes(s.npcid));
  if (shop) {
    if (shops.some((s) => s.shopid === id) || sql.some((l) => l.startsWith(`INSERT INTO shops (shopid, npcid) VALUES (${id},`))) { skipped.push(`${id} ${cs[id]?.name}: shop id taken`); continue; }
    const rows = shopItems.filter((r) => r.shopid === shop.shopid && items.has(r.itemid));
    sql.push(`INSERT INTO shops (shopid, npcid) VALUES (${id}, ${id});`);
    if (rows.length) sql.push(`INSERT INTO shopitems (shopid, itemid, price, pitch, position) VALUES\n${rows.map((r) => `(${id},${r.itemid},${r.price},${r.pitch},${r.position})`).join(',\n')};`);
  }
}
fs.writeFileSync('database/classic-shops.sql', `-- Classic NPC shops copied from the v83 shop of the same-name NPC (items Classic lacks left out).\n-- Run once: tools/classic-npc-port.mjs writes it from the v83 tables.\n${sql.join('\n')}\n`);
console.log(`scripts written ${wrote}; blocked (map missing in Classic): ${blocked.length}; shops ${sql.filter((l) => l.startsWith('INSERT INTO shops')).length}; skipped ${skipped.length}`);
console.log(blocked.join('\n')); console.log(skipped.join('\n'));
