#!/usr/bin/env node
/**
 * WZ (PKG1) extractor for MapleStory v83, pure Node.js (no dependencies).
 *
 * Output keeps the WZ directory tree, one JSON per .img plus one PNG per canvas:
 *   assets/Character/00002000.img.json
 *   assets/Character/00002000.img/stand1/0/body.png
 *   assets/Map/Map/Map1/100000000.img.json
 *   assets/Sound/Bgm00.img/FloralLife.mp3
 *
 * JSON node shapes:
 *   canvas  -> { "_canvas": "<png path relative to assets/>", "_w", "_h", ...child props }
 *   vector  -> [x, y]
 *   uol     -> { "_uol": "../relative/path" }
 *   sound   -> { "_sound": "<file path relative to assets/>" }
 *   convex  -> [[x,y], ...]
 *
 * Usage: node tools/wz-extract.mjs <wzDir> <outDir> [Character Map ...] [--json-only] [--only=sub/path]
 */
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';
import { readMsPack } from './ms-pack.mjs';
import { mergeQuestData } from './quest-merge.mjs';
import { convertMakeCharInfo } from './make-char-info.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

// ---------------------------------------------------------------- key
// String key: GMS-encrypted WZs use key_gms; current client builds store strings unencrypted (all-zero key).
// Each WzFile tries both and the one that decodes its names wins (KEY is set to it).
function loadGmsKey() {
  const candidates = [
    path.join(__dirname, 'key_gms.bin'),
    path.join(__dirname, '../../NoLifeWzToNx/Keys.cpp'),
  ];
  for (const p of candidates) {
    if (!fs.existsSync(p)) continue;
    if (p.endsWith('.bin')) return fs.readFileSync(p);
    const src = fs.readFileSync(p, 'utf8');
    const i = src.indexOf('key_gms[');
    const body = src.slice(src.indexOf('{', i) + 1, src.indexOf('}', i));
    const bytes = Buffer.from(body.match(/0x[0-9a-fA-F]{1,2}/g).map((h) => parseInt(h, 16)));
    fs.writeFileSync(path.join(__dirname, 'key_gms.bin'), bytes); // cache for next run
    return bytes;
  }
  throw new Error('key_gms not found (expected tools/key_gms.bin or NoLifeWzToNx/Keys.cpp)');
}
const KEYS = [loadGmsKey(), Buffer.alloc(65536)];
let KEY = KEYS[0];

// ---------------------------------------------------------------- PNG / pixel decode
const CRC_TABLE = new Int32Array(256).map((_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c;
});
function crc32(buf) {
  let c = -1;
  for (let i = 0; i < buf.length; i++) c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ -1) >>> 0;
}
function chunk(type, data) {
  const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
  const td = Buffer.concat([Buffer.from(type, 'ascii'), data]);
  const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(td));
  return Buffer.concat([len, td, crc]);
}
function encodePNG(w, h, rgba) {
  const raw = Buffer.alloc((w * 4 + 1) * h);
  for (let y = 0; y < h; y++) rgba.copy(raw, y * (w * 4 + 1) + 1, y * w * 4, (y + 1) * w * 4);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4);
  ihdr[8] = 8; ihdr[9] = 6;
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr), chunk('IDAT', zlib.deflateSync(raw, { level: 6 })), chunk('IEND', Buffer.alloc(0)),
  ]);
}

const c5 = (v) => (v << 3) | (v >> 2);
const c6 = (v) => (v << 2) | (v >> 4);

function rgb565(v, out, o) {
  out[o] = c5((v >> 11) & 31); out[o + 1] = c6((v >> 5) & 63); out[o + 2] = c5(v & 31); out[o + 3] = 255;
}

function decodeDXT(w, h, src, dxt5) {
  const out = Buffer.alloc(w * h * 4);
  const col = new Uint8Array(16), alpha = new Uint8Array(16);
  let p = 0;
  for (let by = 0; by < h; by += 4) {
    for (let bx = 0; bx < w; bx += 4) {
      if (dxt5) {
        const a0 = src[p], a1 = src[p + 1];
        const tbl = [a0, a1];
        if (a0 > a1) for (let i = 1; i < 7; i++) tbl.push(((7 - i) * a0 + i * a1) / 7 | 0);
        else { for (let i = 1; i < 5; i++) tbl.push(((5 - i) * a0 + i * a1) / 5 | 0); tbl.push(0, 255); }
        let bits = 0n;
        for (let i = 0; i < 6; i++) bits |= BigInt(src[p + 2 + i]) << BigInt(8 * i);
        for (let i = 0; i < 16; i++) alpha[i] = tbl[Number((bits >> BigInt(3 * i)) & 7n)];
      } else {
        for (let i = 0; i < 8; i++) {
          alpha[i * 2] = (src[p + i] & 0xf) * 17; alpha[i * 2 + 1] = (src[p + i] >> 4) * 17;
        }
      }
      p += 8;
      const v0 = src[p] | (src[p + 1] << 8), v1 = src[p + 2] | (src[p + 3] << 8);
      const pal = Buffer.alloc(16);
      rgb565(v0, pal, 0); rgb565(v1, pal, 4);
      for (let c = 0; c < 3; c++) {
        pal[8 + c] = (2 * pal[c] + pal[4 + c]) / 3 | 0;
        pal[12 + c] = (pal[c] + 2 * pal[4 + c]) / 3 | 0;
      }
      const idx = src[p + 4] | (src[p + 5] << 8) | (src[p + 6] << 16) | (src[p + 7] << 24);
      p += 8;
      for (let i = 0; i < 16; i++) col[i] = (idx >>> (2 * i)) & 3;
      for (let py = 0; py < 4; py++) for (let px = 0; px < 4; px++) {
        const x = bx + px, y = by + py;
        if (x >= w || y >= h) continue;
        const o = (y * w + x) * 4, i = py * 4 + px, c = col[i] * 4;
        out[o] = pal[c]; out[o + 1] = pal[c + 1]; out[o + 2] = pal[c + 2]; out[o + 3] = alpha[i];
      }
    }
  }
  return out;
}

// ---------------------------------------------------------------- BC7 (texture format 4098)
// Partition tables for the 2- and 3-subset modes (the subset each of the 16 pixels belongs to, per partition id).
const BC7_P2 = '0011001100110011 0001000100010001 0111011101110111 0001001100110111 0000000100010011 0011011101111111 0001001101111111 0000000100110111 0000000000010011 0011011111111111 0000000101111111 0000000000010111 0001011111111111 0000000011111111 0000111111111111 0000000000001111 0000100011101111 0111000100000000 0000000010001110 0111001100010000 0011000100000000 0000100011001110 0000000010001100 0111001100110001 0011000100010000 0000100010001100 0110011001100110 0011011001101100 0001011111101000 0000111111110000 0111000110001110 0011100110011100 0101010101010101 0000111100001111 0101101001011010 0011001111001100 0011110000111100 0101010110101010 0110100101101001 0101101010100101 0111001111001110 0001001111001000 0011001001001100 0011101111011100 0110100110010110 0011110011000011 0110011010011001 0000011001100000 0100111001000000 0010011100100000 0000001001110010 0000010011100100 0110110010010011 0011011011001001 0110001110011100 0011100111000110 0110110011001001 0110001100111001 0111111010000001 0001100011100111 0000111100110011 0011001111110000 0010001011101110 0100010001110111'.split(' ');
const BC7_P3_6 = '0011001102212222 0001001122112221 0000200122112211 0222002200110111 0000000011221122 0011001100220022 0022002211111111 0011001122112211 0000000011112222 0000111111112222 0000111122222222 0012001200120012 0112011201120112 0122012201220122 0011011211221222 0011200122002220 0001001101121122 0111001120012200 0000112211221122 0022002200221111 0111011102220222 0001000122212221 0000001101220122 0000110022102210 0122012200110000 0012001211222222 0110122112210110 0000011012211221 0022110211020022 0110011020022222 0011012201220011 0000200022112221 0000000211221222 0222002200120011 0011001200220222 0120012001200120 0000111122220000 0120120120120120 0120201212010120 0011220011220011 0011112222000011 0101010122222222 0000000021212121 0022112200221122 0022001100220011 0220122102201221 0101222222220101 0000212121212121 0101010101012222 0222011102220111 0002111200021112 0000211221122112 0222011101110222 0002111211120002 0110011001102222 0000000021122112 0110011022222222 0022001100110022 0022112211220022 0000000000002112 0002000100020001 0222122202221222 0101222222222222 0111201122012220'.split(' ');
const BC7_P3_4 = '0011001102212222 0001001122112221 0000200122112211 0222002200110111 0000000011221122 0011001100220022 0022002211111111 0011001122112211 0000000011112222 0000111111112222 0000111122222222 0012001200120012 0112011201120112 0122012201220122 0011011211221222 0011200122002220'.split(' ');
const BC7_ANCHOR2 = [15,15,15,15,15,15,15,15,15,15,15,15,15,15,15,15,15,2,8,2,2,8,8,15,2,8,2,2,8,8,2,2,15,15,6,8,2,8,15,15,2,8,2,2,2,15,15,6,6,2,6,8,15,15,2,2,15,15,15,15,15,2,2,15];
const BC7_ANCHOR3A = [3,3,15,15,8,3,15,15,8,8,6,6,6,5,3,3,3,3,8,15,3,3,6,10,5,8,8,6,8,5,15,15,8,15,3,5,6,10,8,15,15,3,15,5,15,15,15,15,3,15,5,5,5,8,5,10,5,10,8,13,15,12,3,3];
const BC7_ANCHOR3B = [15,8,8,3,15,15,3,8,15,15,15,15,15,15,15,8,15,8,15,3,15,8,15,8,3,15,6,10,15,15,10,8,15,3,15,10,10,8,9,10,6,15,8,15,3,6,6,8,15,3,15,15,15,15,15,15,15,15,15,15,3,15,15,8];
// [subsets, partition bits, rotation bits, index-select bits, colour bits, alpha bits, per-endpoint p-bit, shared p-bit, index bits, alpha index bits]
const BC7_MODES = [[3,4,0,0,4,0,1,0,3,0],[2,6,0,0,6,0,0,1,3,0],[3,6,0,0,5,0,0,0,2,0],[2,6,0,0,7,0,1,0,2,0],[1,0,2,1,5,6,0,0,2,3],[1,0,2,0,7,8,0,0,2,2],[1,0,0,0,7,7,1,0,4,0],[2,6,0,0,5,5,1,0,2,0]];
const BC7_W = { 2: [0, 21, 43, 64], 3: [0, 9, 18, 27, 37, 46, 55, 64], 4: [0, 4, 9, 13, 17, 21, 26, 30, 34, 38, 43, 47, 51, 55, 60, 64] };

/** One 16-byte block to 16 RGBA pixels (row-major) in out[0..64). */
function decodeBC7Block(b, o, out) {
  let bit = 0;
  const rd = (n) => { let v = 0; for (let i = 0; i < n; i++, bit++) v |= ((b[o + (bit >> 3)] >> (bit & 7)) & 1) << i; return v; };
  let mode = 0;
  while (mode < 8 && !rd(1)) mode++;
  if (mode >= 8) { out.fill(0); return; }
  const [ns, pb, rb, isb, cb, ab, epb, spb, ib, ib2] = BC7_MODES[mode];
  const rot = rd(rb), idxSel = rd(isb), part = rd(pb);
  const nep = ns * 2;
  const ep = Array.from({ length: nep }, () => [0, 0, 0, 255]);
  for (let c = 0; c < 3; c++) for (let e = 0; e < nep; e++) ep[e][c] = rd(cb);
  if (ab) for (let e = 0; e < nep; e++) ep[e][3] = rd(ab);
  const pbits = [];
  if (epb) for (let e = 0; e < nep; e++) pbits.push(rd(1));
  else if (spb) for (let s = 0; s < ns; s++) { const p = rd(1); pbits.push(p, p); }
  const hasP = epb || spb;
  const ex = (v, bits) => { const t = bits; return ((v << (8 - t)) | (v >> (2 * t - 8))) & 255; };
  for (let e = 0; e < nep; e++) {
    for (let c = 0; c < 4; c++) {
      const bits = c < 3 ? cb : ab;
      if (c === 3 && !ab) continue;
      let v = ep[e][c], t = bits;
      if (hasP) { v = (v << 1) | pbits[e]; t++; }
      ep[e][c] = ex(v, t);
    }
  }
  const table = ns === 1 ? null : ns === 2 ? BC7_P2[part] : pb === 4 ? BC7_P3_4[part] : BC7_P3_6[part];
  const sub = (i) => (table ? table.charCodeAt(i) - 48 : 0);
  const anchor = (s) => (s === 0 ? 0 : ns === 2 ? BC7_ANCHOR2[part] : s === 1 ? BC7_ANCHOR3A[part] : BC7_ANCHOR3B[part]);
  const readIdx = (bits) => { const a = new Array(16); for (let i = 0; i < 16; i++) { const s = sub(i); a[i] = rd(i === anchor(s) ? bits - 1 : bits); } return a; };
  let ci, ai;
  if (ib2) { const first = readIdx(ib), second = readIdx(ib2); ci = idxSel ? second : first; ai = idxSel ? first : second; }
  else { ci = readIdx(ib); ai = ci; }
  const cBits = ib2 ? (idxSel ? ib2 : ib) : ib, aBits = ib2 ? (idxSel ? ib : ib2) : ib;
  for (let i = 0; i < 16; i++) {
    const s = sub(i), e0 = ep[s * 2], e1 = ep[s * 2 + 1];
    const wc = BC7_W[cBits][ci[i]], wa = BC7_W[aBits][ai[i]];
    const px = [0, 1, 2].map((c) => (e0[c] * (64 - wc) + e1[c] * wc + 32) >> 6);
    px.push(ab ? (e0[3] * (64 - wa) + e1[3] * wa + 32) >> 6 : 255);
    if (rot) { const t = px[3]; px[3] = px[rot - 1]; px[rot - 1] = t; }
    out[i * 4] = px[0]; out[i * 4 + 1] = px[1]; out[i * 4 + 2] = px[2]; out[i * 4 + 3] = px[3];
  }
}

function decodeBC7(w, h, src) {
  const out = Buffer.alloc(w * h * 4), blk = new Uint8Array(64);
  const bw = Math.ceil(w / 4), bh = Math.ceil(h / 4);
  for (let by = 0; by < bh; by++) for (let bx = 0; bx < bw; bx++) {
    decodeBC7Block(src, (by * bw + bx) * 16, blk);
    for (let py = 0; py < 4; py++) for (let px = 0; px < 4; px++) {
      const x = bx * 4 + px, y = by * 4 + py;
      if (x >= w || y >= h) continue;
      const o = (y * w + x) * 4, i = (py * 4 + px) * 4;
      out[o] = blk[i]; out[o + 1] = blk[i + 1]; out[o + 2] = blk[i + 2]; out[o + 3] = blk[i + 3];
    }
  }
  return out;
}

/** Returns RGBA buffer or null. format = fmt + fmt2 as stored in WZ. */
function decodePixels(w, h, fmt, px) {
  const n = w * h;
  const out = Buffer.alloc(n * 4);
  switch (fmt) {
    case 1: // BGRA4444
      for (let i = 0; i < n; i++) {
        const lo = px[i * 2], hi = px[i * 2 + 1];
        out[i * 4] = (hi & 15) * 17; out[i * 4 + 1] = (lo >> 4) * 17; out[i * 4 + 2] = (lo & 15) * 17; out[i * 4 + 3] = (hi >> 4) * 17;
      }
      return out;
    case 2: // BGRA8888
      for (let i = 0; i < n; i++) {
        out[i * 4] = px[i * 4 + 2]; out[i * 4 + 1] = px[i * 4 + 1]; out[i * 4 + 2] = px[i * 4]; out[i * 4 + 3] = px[i * 4 + 3];
      }
      return out;
    case 3: // DXT3 grayscale (rare)
    case 1026: return decodeDXT(w, h, px, false);
    case 2050: return decodeDXT(w, h, px, true);
    case 4098: return decodeBC7(w, h, px);
    case 513: // RGB565
      for (let i = 0; i < n; i++) rgb565(px[i * 2] | (px[i * 2 + 1] << 8), out, i * 4);
      return out;
    case 517: { // RGB565, one value per 16x16 block
      const bw = Math.ceil(w / 16);
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        const b = ((y >> 4) * bw + (x >> 4)) * 2;
        rgb565(px[b] | (px[b + 1] << 8), out, (y * w + x) * 4);
      }
      return out;
    }
    default: return null;
  }
}
const BPP = { 1: 2, 2: 4, 3: 1, 513: 2, 517: 2 / 256, 1026: 1, 2050: 1, 4098: 1 };

/** Node names like "button:select" are not legal Windows file names (':' starts an alternate data stream). */
const fileSafe = (rel) => rel.replace(/[:*?"<>|]/g, '_');

/** Things a run could not read, reported at the end (and failing the run) so a client patch that adds a new format shows up. */
const problems = { files: [], imgs: [], formats: {}, canvasErrors: 0, unresolved: 0, unresolvedSamples: [] };

// ---------------------------------------------------------------- WZ reader
class Reader {
  constructor(buf, start) { this.b = buf; this.pos = 0; this.start = start; }
  u8() { return this.b[this.pos++]; }
  i8() { return this.b.readInt8(this.pos++); }
  u16() { const v = this.b.readUInt16LE(this.pos); this.pos += 2; return v; }
  i16() { const v = this.b.readInt16LE(this.pos); this.pos += 2; return v; }
  u32() { const v = this.b.readUInt32LE(this.pos); this.pos += 4; return v; }
  i32() { const v = this.b.readInt32LE(this.pos); this.pos += 4; return v; }
  f32() { const v = this.b.readFloatLE(this.pos); this.pos += 4; return v; }
  f64() { const v = this.b.readDoubleLE(this.pos); this.pos += 8; return v; }
  cint() { const v = this.i8(); return v === -128 ? this.i32() : v; }
  clong() { const v = this.i8(); if (v !== -128) return v; const r = Number(this.b.readBigInt64LE(this.pos)); this.pos += 8; return r; }

  str() {
    const s = this.i8();
    if (s === 0) return '';
    if (s > 0) { // UTF-16
      const len = s === 127 ? this.i32() : s;
      let mask = 0xaaaa, out = '';
      for (let i = 0; i < len; i++) {
        let c = this.u16() ^ mask ^ (KEY[i * 2] | (KEY[i * 2 + 1] << 8));
        mask = (mask + 1) & 0xffff;
        out += String.fromCharCode(c);
      }
      return out;
    }
    const len = s === -128 ? this.i32() : -s;
    let mask = 0xaa, out = '';
    for (let i = 0; i < len; i++) {
      out += String.fromCharCode(this.u8() ^ mask ^ KEY[i]);
      mask = (mask + 1) & 0xff;
    }
    return out;
  }
  strAt(off) { const save = this.pos; this.pos = off; const s = this.str(); this.pos = save; return s; }
  /** String block inside an .img: inline (0x00/0x73) or offset ref (0x01/0x1B) relative to img start. */
  strBlock(imgOff) {
    const t = this.u8();
    if (t === 0x00 || t === 0x73) return this.str();
    if (t === 0x01 || t === 0x1b) return this.strAt(imgOff + this.i32());
    throw new Error(`bad string block 0x${t.toString(16)} @${this.pos - 1}`);
  }
}

function versionHash(v) {
  let h = 0;
  for (const c of String(v)) h = (Math.imul(h, 32) + c.charCodeAt(0) + 1) >>> 0;
  const enc = (0xff ^ (h >>> 24) ^ ((h >>> 16) & 0xff) ^ ((h >>> 8) & 0xff) ^ (h & 0xff)) & 0xff;
  return { h, enc };
}

class WzFile {
  constructor(file) {
    this.buf = fs.readFileSync(file);
    if (this.buf.toString('ascii', 0, 4) !== 'PKG1') throw new Error('not PKG1');
    this.start = this.buf.readUInt32LE(12);
    this.r = new Reader(this.buf, this.start);
    this.enc = this.buf.readUInt16LE(this.start);
    this._detectVersion();
  }
  _offset(posOfField, stored) {
    let h = (~(posOfField - this.start)) >>> 0;
    h = Math.imul(h, this.hash) >>> 0;
    h = (h - 0x581c3f6d) >>> 0;
    const s = h & 0x1f;
    h = ((h << s) | (h >>> (32 - s))) >>> 0;
    return (((h ^ stored) >>> 0) + this.start * 2) >>> 0; // offsets are uint32 and wrap
  }
  _detectVersion() {
    for (const key of KEYS) {
      KEY = key;
      if (this._detectWith()) { this.key = key; return; }
    }
    throw new Error('could not detect WZ version');
  }
  _detectWith() {
    for (let v = 1; v < 1000; v++) {
      const { h, enc } = versionHash(v);
      if (enc !== this.enc) continue;
      this.hash = h;
      try {
        const entries = this.readDir(this.start + 2);
        if (entries.every((e) => e.offset > 0 && e.offset < this.buf.length && /^[ -~]+$/.test(e.name)) &&
            entries.filter((e) => e.type === 4).every((e) => this.buf[e.offset] === 0x73) &&
            entries.filter((e) => e.type === 3).every((e) => { try { this.readDir(e.offset); return true; } catch { return false; } })) {
          this.version = v; return true;
        }
      } catch { /* try next */ }
    }
    return false;
  }
  readDir(off) {
    const r = this.r; r.pos = off;
    const count = r.cint();
    if (count < 0 || count > 100000) throw new Error('bad dir count');
    const out = [];
    for (let i = 0; i < count; i++) {
      let type = r.u8(), name;
      if (type === 1) { r.pos += 10; continue; }
      if (type === 2) {
        const ref = r.i32();
        const save = r.pos; r.pos = this.start + ref;
        type = r.u8(); name = r.str();
        r.pos = save;
      } else if (type === 3 || type === 4) name = r.str();
      else throw new Error(`bad dir entry type ${type}`);
      const size = r.cint(); r.cint(); // checksum
      const fieldPos = r.pos;
      const offset = this._offset(fieldPos, r.u32());
      out.push({ type, name, size, offset });
    }
    return out;
  }
}

// ---------------------------------------------------------------- img parsing
class ImgExtractor {
  constructor(wz, imgOff, outDir, relBase, opts) {
    this.wz = wz; this.r = new Reader(wz.buf, wz.start); this.imgOff = imgOff;
    this.outDir = outDir; this.relBase = relBase; this.opts = opts;
    this.stats = { png: 0, snd: 0, skip: 0 };
  }
  run() {
    KEY = this.wz.key;
    const r = this.r; r.pos = this.imgOff;
    const type = r.strBlock(this.imgOff);
    if (type !== 'Property') throw new Error(`img root is ${type}`);
    r.pos += 2;
    return this.props('');
  }
  props(p) {
    const r = this.r, node = {}, names = [];
    const count = r.cint();
    for (let i = 0; i < count; i++) {
      const name = r.strBlock(this.imgOff);
      names.push(name);
      const t = r.u8();
      const sub = p ? `${p}/${name}` : name;
      switch (t) {
        case 0: node[name] = null; break;
        case 2: case 11: node[name] = r.i16(); break;
        case 3: case 19: node[name] = r.cint(); break;
        case 20: node[name] = r.clong(); break;
        case 4: node[name] = r.u8() === 0x80 ? r.f32() : 0; break;
        case 5: node[name] = r.f64(); break;
        case 8: node[name] = r.strBlock(this.imgOff); break;
        case 9: {
          const len = r.u32(); const end = r.pos + len;
          node[name] = this.ext(sub);
          r.pos = end;
          break;
        }
        default: throw new Error(`unknown prop type ${t} at ${sub}`);
      }
    }
    // JS objects list integer-like keys first, in number order: keep the file's own order when that changes it
    const keys = Object.keys(node);
    if (keys.some((k, i) => k !== names[i])) node._order = names;
    return node;
  }
  ext(p) {
    const r = this.r;
    const type = r.strBlock(this.imgOff);
    switch (type) {
      case 'Property': r.pos += 2; return this.props(p);
      case 'Shape2D#Vector2D': return [r.cint(), r.cint()];
      case 'Shape2D#Convex2D': { const n = r.cint(); const a = []; for (let i = 0; i < n; i++) a.push(this.ext(`${p}/${i}`)); return a; }
      case 'UOL': r.pos += 1; return { _uol: r.strBlock(this.imgOff) };
      case 'Canvas': return this.canvas(p);
      case 'Sound_DX8': return this.sound(p);
      case 'RawData': return this.rawData(p);
      default: throw new Error(`unknown ext type ${type} at ${p}`);
    }
  }
  canvas(p) {
    const r = this.r;
    r.pos += 1;
    const node = r.u8() === 1 ? (r.pos += 2, this.props(p)) : {};
    const w = r.cint(), h = r.cint();
    const fmt = r.cint() + r.u8();
    r.pos += 4;
    const len = r.i32() - 1;
    r.pos += 1;
    const data = this.wz.buf.subarray(r.pos, r.pos + len);
    r.pos += len;
    const rel = fileSafe(`${this.relBase}/${p}.png`);
    node._w = w; node._h = h; node._canvas = rel;
    if (!this.opts.jsonOnly) {
      try {
        const px = inflateCanvas(data, Math.ceil(w * h * (BPP[fmt] ?? 4)));
        const rgba = px && decodePixels(w, h, fmt, px);
        if (rgba) {
          const file = path.join(this.outDir, rel);
          fs.mkdirSync(path.dirname(file), { recursive: true });
          fs.writeFileSync(file, encodePNG(w, h, rgba));
          this.stats.png++;
        } else { this.stats.skip++; node._fmt = fmt; problems.formats[fmt] = (problems.formats[fmt] || 0) + 1; }
      } catch (e) { this.stats.skip++; problems.canvasErrors++; node._err = String(e.message || e); }
    }
    return node;
  }
  rawData(p) {
    const r = this.r;
    r.pos += 1;
    const node = r.u8() === 1 ? (r.pos += 2, this.props(p)) : {};
    const len = r.i32();
    const data = this.wz.buf.subarray(r.pos, r.pos + len);
    r.pos += len;
    const rel = fileSafe(`${this.relBase}/${p}.bin`);
    node._raw = rel; node._len = len;
    if (!this.opts.jsonOnly) {
      const out = path.join(this.outDir, rel);
      fs.mkdirSync(path.dirname(out), { recursive: true });
      fs.writeFileSync(out, data);
    }
    return node;
  }
  sound(p) {
    const r = this.r;
    r.pos += 1;
    const len = r.cint(); const ms = r.cint();
    r.pos += 51;
    const fmtLen = r.u8();
    const wfx = this.wz.buf.subarray(r.pos, r.pos + fmtLen);
    r.pos += fmtLen;
    const data = this.wz.buf.subarray(r.pos, r.pos + len);
    r.pos += len;
    const tag = fmtLen >= 2 ? wfx.readUInt16LE(0) : 0x55;
    let file, bytes;
    if (tag === 0x55 || fmtLen === 0) { file = fileSafe(`${this.relBase}/${p}.mp3`); bytes = data; }
    else {
      file = fileSafe(`${this.relBase}/${p}.wav`);
      const hdr = Buffer.alloc(12 + 8 + 16 + 8);
      hdr.write('RIFF', 0); hdr.writeUInt32LE(36 + len, 4); hdr.write('WAVE', 8);
      hdr.write('fmt ', 12); hdr.writeUInt32LE(16, 16); wfx.copy(hdr, 20, 0, 16);
      hdr.write('data', 36); hdr.writeUInt32LE(len, 40);
      bytes = Buffer.concat([hdr, data]);
    }
    if (!this.opts.jsonOnly) {
      const out = path.join(this.outDir, file);
      fs.mkdirSync(path.dirname(out), { recursive: true });
      fs.writeFileSync(out, bytes);
      this.stats.snd++;
    }
    return { _sound: file, _ms: ms };
  }
}

function inflateCanvas(data, expected) {
  const hdr = data.readUInt16BE(0);
  let z = data;
  if (!(hdr === 0x789c || hdr === 0x78da || hdr === 0x7801 || hdr === 0x785e)) {
    // listWz-style encrypted blocks: [i32 len][len bytes xor KEY]...
    const parts = []; let p = 0;
    while (p + 4 <= data.length) {
      const n = data.readInt32LE(p); p += 4;
      if (n <= 0 || p + n > data.length) break;
      const blk = Buffer.from(data.subarray(p, p + n));
      for (let i = 0; i < n; i++) blk[i] ^= KEY[i];
      parts.push(blk); p += n;
    }
    z = Buffer.concat(parts);
  }
  const px = zlib.inflateSync(z, { finishFlush: zlib.constants.Z_SYNC_FLUSH });
  return px.length >= expected ? px : null;
}

// ---------------------------------------------------------------- main
function walk(wz, dirOff, rel, outRoot, opts, totals) {
  for (const e of wz.readDir(dirOff)) {
    const childRel = rel ? `${rel}/${e.name}` : e.name;
    if (e.type === 3) { walk(wz, e.offset, childRel, outRoot, opts, totals); continue; }
    if (opts.only && !childRel.startsWith(opts.only)) continue;
    const jsonFile = path.join(outRoot, `${childRel}.json`);
    if (opts.resume && fs.existsSync(jsonFile)) continue;
    try {
      const ex = new ImgExtractor(wz, e.offset, outRoot, childRel, opts);
      const tree = ex.run();
      fs.mkdirSync(path.dirname(jsonFile), { recursive: true });
      fs.writeFileSync(jsonFile, JSON.stringify(tree));
      totals.img++; totals.png += ex.stats.png; totals.snd += ex.stats.snd; totals.skip += ex.stats.skip;
    } catch (err) {
      totals.err++;
      problems.imgs.push(`${path.relative(outDir, outRoot)}/${childRel}: ${err.message}`.replace(/\\/g, '/'));
      console.error(`  ERR ${childRel}: ${err.message}`);
    }
    if (totals.img % 500 === 0) process.stdout.write(`  ...${totals.img} imgs, ${totals.png} png\n`);
  }
}

const args = process.argv.slice(2);
const flags = Object.fromEntries(args.filter((a) => a.startsWith('--')).map((a) => { const [k, v] = a.slice(2).split('='); return [k, v ?? true]; }));
const pos = args.filter((a) => !a.startsWith('--'));
const wzDir = pos[0] || path.join(__dirname, '..');
const outDir = pos[1] || path.join(__dirname, '../assets');
const pick = pos.slice(2);
const opts = { jsonOnly: !!flags['json-only'], only: flags.only, resume: !!flags.resume };

const wzIn = (d) => fs.readdirSync(d).filter((f) => f.endsWith('.wz') && f !== 'List.wz');

/**
 * Current client layout: <wzDir>/<Category>/[<Sub>/...]/<Name>.wz + <Name>_000.wz, with pixel data in a sibling
 * _Canvas folder. Every .wz in a folder writes under <outDir>/<Category>/<Sub>/..., so Character/Hair/Hair_000.wz gives
 * Character/Hair/<id>.img.json (the same tree the legacy single-file WZs produce).
 */
function clientJobs(dir, rel = '') {
  const jobs = rel ? wzIn(dir).map((f) => ({ file: path.join(dir, f), rel })) : [];
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    if (e.isDirectory()) jobs.push(...clientJobs(path.join(dir, e.name), rel ? `${rel}/${e.name}` : e.name));
  }
  return jobs;
}

/** A `.ms` pack: its entries are plain WZ images ("Mob/0000001.img"), written under <outDir>/<first segment>/. */
function runPack(file, outDir) {
  const t0 = Date.now(), name = path.basename(file);
  const totals = { img: 0, png: 0, snd: 0, skip: 0, err: 0 }, cats = new Set();
  try {
    const pack = readMsPack(file);
    for (const en of pack.entries) {
      const [cat, ...rest] = en.name.split('/');
      const childRel = rest.join('/');
      if (!childRel.endsWith('.img')) continue;   // e.g. pack_ignore.txt
      try {
        const wz = { buf: pack.image(en), start: 0, key: KEYS[1] };
        const ex = new ImgExtractor(wz, 0, path.join(outDir, cat), childRel, opts);
        const tree = ex.run();
        const jsonFile = path.join(outDir, cat, `${childRel}.json`);
        fs.mkdirSync(path.dirname(jsonFile), { recursive: true });
        fs.writeFileSync(jsonFile, JSON.stringify(tree));
        totals.img++; totals.png += ex.stats.png; totals.snd += ex.stats.snd; totals.skip += ex.stats.skip;
        cats.add(cat);
      } catch (err) {
        totals.err++;
        problems.imgs.push(`${en.name} (${name}): ${err.message}`);
        console.error(`  ERR ${en.name}: ${err.message}`);
      }
    }
  } catch (e) {
    problems.files.push(`Packs/${name}: ${e.message}`);
    console.error(`=== Packs/${name}: ${e.message}`);
  }
  console.log(`=== Packs/${name} ${JSON.stringify(totals)} in ${((Date.now() - t0) / 1000).toFixed(1)}s`);
  return cats;
}

/** _outlink "<Category>/<dir>/_Canvas/<x>.img/<path>" points at a canvas the _Canvas WZ extracted: copy its size and png path. */
function resolveOutlinks(outRoot) {
  const cache = new Map();
  const load = (f) => {
    if (!cache.has(f)) {
      if (cache.size > 40) cache.delete(cache.keys().next().value);
      cache.set(f, fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, 'utf8')) : null);
    }
    return cache.get(f);
  };
  let linked = 0, missing = 0;
  const fix = (node) => {
    if (node === null || typeof node !== 'object') return false;
    let changed = false;
    if (typeof node._outlink === 'string' && node._canvas) {
      const segs = node._outlink.split('/').slice(1);            // drop the category
      const k = segs.findIndex((x) => x.endsWith('.img'));
      const tree = k >= 0 ? load(path.join(outRoot, ...segs.slice(0, k + 1)) + '.json') : null;
      let leaf = tree;
      for (const seg of k >= 0 ? segs.slice(k + 1) : []) leaf = leaf && typeof leaf === 'object' ? leaf[seg] : null;
      if (leaf && leaf._canvas) { node._w = leaf._w; node._h = leaf._h; node._canvas = leaf._canvas; linked++; changed = true; }
      else { missing++; problems.unresolvedSamples.length < 20 && problems.unresolvedSamples.push(node._outlink); }
    }
    for (const v of Object.values(node)) if (fix(v)) changed = true;
    return changed;
  };
  const scan = (dir) => {
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
      const p = path.join(dir, e.name);
      if (e.isDirectory()) { if (!e.name.endsWith('.img')) scan(p); continue; }
      if (!e.name.endsWith('.img.json') || p.includes(`${path.sep}_Canvas${path.sep}`)) continue;
      const txt = fs.readFileSync(p, 'utf8');
      if (!txt.includes('"_outlink"')) continue;
      const tree = JSON.parse(txt);
      if (fix(tree)) fs.writeFileSync(p, JSON.stringify(tree));
    }
  };
  scan(outRoot);
  problems.unresolved += missing;
  return { linked, missing };
}

function runFile(file, outRoot, prefix) {
  const t0 = Date.now();
  const name = path.basename(file);
  try {
    const wz = new WzFile(file);
    const totals = { img: 0, png: 0, snd: 0, skip: 0, err: 0 };
    walk(wz, wz.start + 2, prefix, outRoot, opts, totals);
    if (totals.img || totals.err) console.log(`=== ${path.join(prefix, name)} (v${wz.version}) ${JSON.stringify(totals)} in ${((Date.now() - t0) / 1000).toFixed(1)}s`);
  } catch (e) {
    // the tiny header-only .wz that sits beside each _000 file has no tree to read
    if (fs.statSync(file).size > 1024) { problems.files.push(`${path.relative(wzDir, file).replace(/\\/g, '/')}: ${e.message}`); console.error(`=== ${path.join(prefix, name)}: ${e.message}`); }
  }
}

if (wzIn(wzDir).length) {
  // legacy: a flat folder of WZs, one output folder per WZ
  for (const f of wzIn(wzDir).filter((f) => !pick.length || pick.includes(f.slice(0, -3)))) {
    const t0 = Date.now();
    try {
      const wz = new WzFile(path.join(wzDir, f));
      console.log(`=== ${f} (v${wz.version}) ===`);
      const totals = { img: 0, png: 0, snd: 0, skip: 0, err: 0 };
      walk(wz, wz.start + 2, '', path.join(outDir, f.slice(0, -3)), opts, totals);
      console.log(`  done ${JSON.stringify(totals)} in ${((Date.now() - t0) / 1000).toFixed(1)}s`);
    } catch (e) {
      console.error(`=== ${f}: ${e.message}`);
    }
  }
} else {
  const manifestFile = path.join(outDir, '.extract-manifest.json');
  const old = flags.update && fs.existsSync(manifestFile) ? JSON.parse(fs.readFileSync(manifestFile, 'utf8')) : {};
  const manifest = fs.existsSync(manifestFile) ? JSON.parse(fs.readFileSync(manifestFile, 'utf8')) : {};
  const jobs = clientJobs(wzDir).filter((j) => !pick.length || pick.includes(j.rel.split('/')[0]));
  const cats = new Set();
  let skippedJobs = 0;
  for (const j of jobs) {
    const [cat, ...sub] = j.rel.split('/');
    const st = fs.statSync(j.file), id = path.relative(wzDir, j.file).replace(/\\/g, '/');
    const sig = `${st.size}:${Math.floor(st.mtimeMs)}`;
    if (flags.update && old[id] === sig) { skippedJobs++; continue; }
    cats.add(cat);
    runFile(j.file, path.join(outDir, cat), sub.join('/'));
    manifest[id] = sig;
  }
  if (flags.update) console.log(`update: ${jobs.length - skippedJobs} WZ files changed or new, ${skippedJobs} unchanged`);
  const packDir = path.join(wzDir, 'Packs');
  if (fs.existsSync(packDir)) {
    for (const f of fs.readdirSync(packDir).filter((f) => f.endsWith('.ms') && (!pick.length || pick.includes(f.split('_')[0])))) {
      const file = path.join(packDir, f), st = fs.statSync(file), id = `Packs/${f}`, sig = `${st.size}:${Math.floor(st.mtimeMs)}`;
      if (flags.update && old[id] === sig) { skippedJobs++; continue; }
      for (const c of runPack(file, outDir)) cats.add(c);
      manifest[id] = sig;
    }
  }
  for (const cat of cats) {
    const r = resolveOutlinks(path.join(outDir, cat));
    if (cat === 'Etc' && convertMakeCharInfo(path.join(outDir, cat))) console.log('=== Etc: added the numbered creation rows to MakeCharInfo');
    if (cat === 'Quest') { const q = mergeQuestData(path.join(outDir, cat)); if (q) console.log(`=== Quest: merged ${q} quests from QuestData into QuestInfo/Check/Act/Say`); }
    if (r.linked || r.missing) console.log(`=== ${cat}: linked ${r.linked} canvases from _Canvas, ${r.missing} unresolved`);
  }
  // data this extractor cannot read yet
  const notRead = [];
  const bad = problems.files.length + problems.imgs.length + problems.canvasErrors + Object.keys(problems.formats).length + problems.unresolved;
  fs.mkdirSync(outDir, { recursive: true });
  fs.writeFileSync(manifestFile, JSON.stringify(manifest, null, 1));
  fs.writeFileSync(path.join(outDir, 'extract-report.json'), JSON.stringify({ when: new Date().toISOString(), source: wzDir, problems, notRead }, null, 1));
  console.log('\n---------------- extraction report');
  for (const n of notRead) console.log(`note: ${n}`);
  if (!bad) console.log('OK: every WZ read, every image decoded, every _outlink resolved.');
  else {
    if (problems.files.length) console.log(`FAILED WZ files (${problems.files.length}):\n  ${problems.files.slice(0, 10).join('\n  ')}`);
    if (problems.imgs.length) console.log(`FAILED imgs (${problems.imgs.length}):\n  ${problems.imgs.slice(0, 10).join('\n  ')}`);
    if (Object.keys(problems.formats).length) console.log(`UNKNOWN image formats (count by format id): ${JSON.stringify(problems.formats)}`);
    if (problems.canvasErrors) console.log(`image decode errors: ${problems.canvasErrors}`);
    if (problems.unresolved) console.log(`UNRESOLVED _outlinks: ${problems.unresolved}, e.g. ${problems.unresolvedSamples.slice(0, 3).join(', ')}`);
    process.exitCode = 1;
  }
}
