/**
 * Reader for the MapleStory Classic `.ms` packs (Packs/Mob_00000.ms, Packs/Skill_00000.ms, ...).
 *
 * A pack is a bag of ordinary WZ images with an encrypted table of contents. Format "v2" (version byte 4, ChaCha20),
 * worked out from the open-source wzlib-rs / WzComparerR2 readers and checked against the Classic files themselves:
 *
 *   [random prefix: rbc bytes][version byte][i32 saltLen][salt: saltLen x 2 bytes][8-byte header][padding][entry table]...[data]
 *
 * - File name (lower case) decides the prefix length and padding. The prefix is a small LCG stream that also masks the salt.
 * - Header and table are ChaCha20 (nonce 0) under keys built from "<file name><salt>". The table reader restarts its
 *   counter whenever a read ends exactly on a 64-byte block boundary.
 * - Each image's first 1024 bytes are ChaCha20 under a key built from the salt, the image name and its 16-byte entry key;
 *   the rest of the image is stored in the clear. The result is a plain WZ image with unencrypted strings.
 */
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

const MASK = Buffer.from('7B2F35484395 02B9AE91A6E1D8D624B433101D3DC1BBC6F4A5FEB3696B56E475'.replace(/ /g, ''), 'hex');
const sumBytes = (s) => [...Buffer.from(s, 'utf8')].reduce((a, b) => a + b, 0);
const align = (n, a) => Math.ceil(n / a) * a;

function block(key, nonce, counter) {
  const iv = Buffer.alloc(16);
  iv.writeUInt32LE(counter >>> 0, 0);
  nonce.copy(iv, 4);
  return crypto.createCipheriv('chacha20', key, iv).update(Buffer.alloc(64));
}
function chachaXor(data, key, nonce, counter) {
  const out = Buffer.from(data);
  for (let p = 0, c = counter; p < out.length; p += 64, c++) {
    const ks = block(key, nonce, c);
    for (let i = 0; i < 64 && p + i < out.length; i++) out[p + i] ^= ks[i];
  }
  return out;
}

/** Key from "<file name><salt>": the header key, or (entry = true) the table key. */
function tableKey(chars, entry) {
  const key = Buffer.alloc(32), n = chars.length;
  for (let i = 0; i < 32; i++) {
    const v = entry ? i + (i % 3 + 2) * chars[n - 1 - (i % n)] : chars[i % n] + i;
    key[i] = (v & 0xff) ^ MASK[i];
  }
  return key;
}

/** Table reader: continuous ChaCha20 stream whose counter restarts after a read that ends on a block boundary. */
class TableReader {
  constructor(src, key) { this.src = src; this.key = key; this.pos = 0; this.ctr = 0; this.blk = null; }
  read(n) {
    const out = Buffer.alloc(n);
    for (let i = 0; i < n; i++) {
      if (this.pos % 64 === 0 || !this.blk) this.blk = block(this.key, Buffer.alloc(12), this.ctr++);
      out[i] = this.src[this.pos] ^ this.blk[this.pos % 64];
      this.pos++;
    }
    if (this.pos % 64 === 0) this.ctr = 0;
    return out;
  }
  i32() { return this.read(4).readInt32LE(0); }
}

function fnv1a(str) {
  let h = 0x811c9dc5;
  for (const c of str) { h ^= c.charCodeAt(0) & 0xff; h = Math.imul(h, 0x01000193) >>> 0; }
  return h >>> 0;
}

export function readMsPack(file) {
  const d = fs.readFileSync(file);
  const fn = path.basename(file).toLowerCase();
  const sum = sumBytes(fn);
  const rbc = sum % 312 + 30;
  const half = (x) => (((x << 24) >> 24) >> 1) & 0xff;
  if ((d[rbc] ^ half(d[0])) !== 4) throw new Error(`${fn}: not a v2 (ChaCha20) .ms pack`);
  const saltLen = (d.readInt32LE(rbc + 1) & 0xff) ^ half(d[0]);
  let salt = '';
  for (let i = 0; i < saltLen; i++) {
    const a = half(d[i]) ^ d[rbc + 5 + 2 * i];
    salt += String.fromCharCode((((a | 0x4b) << 1) - a - 75) & 0xff);
  }
  const chars = [...(fn + salt)].map((c) => c.charCodeAt(0));
  const hdr = rbc + 5 + saltLen * 2;
  const count = chachaXor(d.subarray(hdr, hdr + 8), tableKey(chars, false), Buffer.alloc(12), 0).readInt32LE(4);
  if (count < 0 || count > 100000) throw new Error(`${fn}: bad entry count ${count}`);
  const tableStart = hdr + 8 + (sum * 3) % 212 + 64;
  const rd = new TableReader(d.subarray(tableStart), tableKey(chars, true));
  const entries = [];
  for (let e = 0; e < count; e++) {
    const nl = rd.i32();
    if (nl <= 0 || nl > 300) throw new Error(`${fn}: bad entry name length at entry ${e}`);
    const name = rd.read(nl * 2).toString('utf16le');
    const en = { name };
    for (const k of ['checksum', 'flags', 'start', 'size', 'sizeAligned', 'unk1', 'unk2']) en[k] = rd.i32();
    en.key = rd.read(16);
    rd.read(4); rd.read(4);   // unk3, unk4: separate reads, because a read ending on a block boundary restarts the counter
    entries.push(en);
  }
  const dataStart = align(tableStart + align(rd.pos, 64), 1024);
  const h = fnv1a(salt), digits = [...String(h)].map(Number), dl = digits.length;
  // per-image nonce and counter come from the salt alone
  const kh = Buffer.alloc(12);
  kh.writeUInt32LE(h, 0); kh.writeUInt32LE(h >>> 1, 4); kh.writeUInt32LE(((h >>> 1) ^ 0x6c) >>> 0, 8);
  for (let i = 0, a = 0, b = 0, c = 90, dd = 0; i < 12; i++, dd--, a += 8, b += 17, c += 43) {
    kh[i] ^= ((dd + 11 * Math.floor(i / 11) + (c ^ (i >> 2)) + (a ^ b)) | 0) & 0xff;
  }
  const nonce = Buffer.concat([Buffer.alloc(4), kh.subarray(0, 8)]), counter = kh.readUInt32LE(8);

  function image(en) {
    const nm = [...en.name].map((c) => c.charCodeAt(0));
    const key = Buffer.alloc(32);
    for (let i = 0; i < 32; i++) {
      const factor = (digits[i % dl] % 2) + en.key[(digits[(i + 2) % dl] + i) % 16] + ((digits[(i + 1) % dl] + i) % 5);
      key[i] = ((i + nm[i % nm.length] * factor) & 0xff) ^ MASK[i];
    }
    const abs = dataStart + en.start * 1024;
    if (abs + en.size > d.length) throw new Error(`${en.name}: data outside the pack`);
    const head = Math.min(en.size, 1024);
    const plain = chachaXor(d.subarray(abs, abs + align(head, 64)), key, nonce, counter).subarray(0, head);
    return en.size > 1024 ? Buffer.concat([plain, d.subarray(abs + 1024, abs + en.size)]) : plain;
  }
  return { salt, entries, image };
}
