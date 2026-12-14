/**
 * Classic keeps one file per quest (Quest/QuestData/<id>.img with QuestInfo, Check, Act and Say inside). The client and the
 * server read the older layout, four files keyed by quest id (Quest/QuestInfo.img, Check.img, Act.img, Say.img), so this
 * builds those from QuestData. Files that are already there and not made by this are left alone (Exclusive, PQuest, ...).
 */
import fs from 'node:fs';
import path from 'node:path';

export function mergeQuestData(questDir) {
  const dataDir = path.join(questDir, 'QuestData');
  if (!fs.existsSync(dataDir)) return 0;
  const parts = { QuestInfo: {}, Check: {}, Act: {}, Say: {} };
  let n = 0;
  const ids = fs.readdirSync(dataDir).filter((f) => f.endsWith('.img.json')).map((f) => f.slice(0, -9))
    .sort((a, b) => Number(a) - Number(b));
  for (const id of ids) {
    const q = JSON.parse(fs.readFileSync(path.join(dataDir, `${id}.img.json`), 'utf8'));
    for (const k of Object.keys(parts)) if (q[k] !== undefined) parts[k][id] = q[k];
    n++;
  }
  for (const [k, v] of Object.entries(parts)) fs.writeFileSync(path.join(questDir, `${k}.img.json`), JSON.stringify(v));
  return n;
}
