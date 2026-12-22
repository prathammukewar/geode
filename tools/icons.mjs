// node tools/icons.mjs
// Draws every icon from the page's own code: the stone of x⁵ − x − 1.
import { writeFileSync } from 'node:fs';
import { deflateSync } from 'node:zlib';
import { makeMap } from '../js/solver.js';
import { sampleStone, paintStone, mineralsFor, stoneExtent } from '../js/stone.js';

const table = Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
const crc = bytes => { let c = 0xffffffff; for (const b of bytes) c = table[(c ^ b) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
function chunk(type, data) {
  const out = Buffer.alloc(12 + data.length);
  out.writeUInt32BE(data.length, 0);
  out.write(type, 4, 'ascii');
  data.copy(out, 8);
  out.writeUInt32BE(crc(out.subarray(4, 8 + data.length)), 8 + data.length);
  return out;
}
function png(size, rgba) {
  const head = Buffer.alloc(13);
  head.writeUInt32BE(size, 0); head.writeUInt32BE(size, 4); head[8] = 8; head[9] = 6;
  const rows = Buffer.alloc((size * 4 + 1) * size);
  for (let y = 0; y < size; y++) Buffer.from(rgba.buffer, y * size * 4, size * 4).copy(rows, y * (size * 4 + 1) + 1);
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', head), chunk('IDAT', deflateSync(rows, { level: 9 })), chunk('IEND', Buffer.alloc(0))]);
}

const map = makeMap([-1, -1, 0, 0, 0, 1]);
const work = sampleStone(map, stoneExtent(map.roots) * 0.94, 201);
let step;
while (!(step = work.next()).done);
const minerals = mineralsFor(map.roots);
const BIG = 1024;
const stone = paintStone(step.value, minerals, 6, new Uint8ClampedArray(BIG * BIG * 4), BIG);

// average the large stone down to `inner` pixels and centre it on `size`
function icon(size, inner, background) {
  const out = new Uint8ClampedArray(size * size * 4), off = (size - inner) / 2, f = BIG / inner;
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    let r = 0, g = 0, b = 0, a = 0, n = 0;
    for (let v = Math.floor((y - off) * f); v < (y - off + 1) * f; v += Math.max(1, f / 6)) for (let u = Math.floor((x - off) * f); u < (x - off + 1) * f; u += Math.max(1, f / 6)) {
      n++;
      const i = (Math.floor(v) * BIG + Math.floor(u)) * 4;
      if (u < 0 || v < 0 || u >= BIG || v >= BIG) continue;
      const w = stone[i + 3];
      r += stone[i] * w; g += stone[i + 1] * w; b += stone[i + 2] * w; a += w;
    }
    const o = (y * size + x) * 4, alpha = a / (n * 255);
    const mix = (c, bg) => (background ? (a ? c / a : 0) * alpha + bg * (1 - alpha) : a ? c / a : 0);
    out[o] = mix(r, 241); out[o + 1] = mix(g, 242); out[o + 2] = mix(b, 240);
    out[o + 3] = background ? 255 : alpha * 255;
  }
  return png(size, out);
}
writeFileSync('assets/favicon.png', icon(64, 64, false));
writeFileSync('assets/icon-192.png', icon(192, 164, true));
writeFileSync('assets/icon-512.png', icon(512, 436, true));
writeFileSync('assets/apple-touch-icon.png', icon(180, 150, true));
writeFileSync('extension/icon-48.png', icon(48, 48, false));
writeFileSync('extension/icon-128.png', icon(128, 112, false));
