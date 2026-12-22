// The stone: a map of every starting point for one equation, drawn as a
// polished slice. Colour says which root the polygon sum reaches from there,
// and each band inward is worth about one more correct digit per pass. The
// dark rock is where the sum blows up. Nothing here is decoration: the bands
// are level sets of digits = V · log10(radius) from solver.js.

// Twelve, because a polynomial of the highest degree the page takes can have
// twelve real roots, and no two of them should look the same.
const MINERALS = [
  { name: 'carnelian', stops: [[104, 30, 14], [190, 74, 38], [236, 158, 116], [255, 243, 234]] },
  { name: 'blue lace', stops: [[20, 52, 92], [56, 114, 178], [150, 193, 230], [241, 248, 255]] },
  { name: 'moss', stops: [[24, 62, 44], [70, 132, 92], [157, 205, 168], [241, 251, 243]] },
  { name: 'amber', stops: [[108, 62, 6], [204, 142, 38], [240, 205, 130], [255, 249, 232]] },
  { name: 'rose', stops: [[88, 26, 56], [174, 76, 118], [226, 162, 192], [255, 243, 249]] },
  { name: 'amethyst', stops: [[56, 34, 100], [124, 84, 190], [190, 162, 232], [247, 242, 255]] },
  { name: 'peridot', stops: [[60, 68, 10], [146, 160, 34], [208, 218, 122], [251, 253, 234]] },
  { name: 'teal', stops: [[12, 64, 68], [42, 136, 138], [142, 205, 201], [239, 251, 250]] },
  { name: 'jasper', stops: [[70, 8, 20], [138, 22, 44], [218, 118, 130], [255, 239, 241]] },
  { name: 'sodalite', stops: [[18, 22, 78], [54, 60, 150], [146, 154, 222], [241, 243, 255]] },
  { name: 'tiger eye', stops: [[56, 36, 20], [126, 86, 54], [204, 170, 136], [253, 246, 238]] },
  { name: 'opal', stops: [[122, 78, 90], [224, 158, 172], [243, 209, 216], [255, 247, 249]] },
];
const DEEPEST = 16; // bands past this many digits all read as the bright core

// Roots that mirror each other across the real axis share a mineral, so the
// slice stays symmetric and the legend stays short.
export function mineralsFor(roots) {
  const out = [];
  let next = 0;
  roots.forEach((z, i) => {
    const twin = roots.findIndex((q, k) => k < i && Math.hypot(q[0] - z[0], q[1] + z[1]) < 1e-6 * (1 + Math.hypot(z[0], z[1])));
    out.push(twin >= 0 ? out[twin] : next++);
  });
  return out.map(k => k % MINERALS.length);
}
export const mineralColor = k => `rgb(${MINERALS[k].stops[1].join(',')})`;

// How far from 0 the slice reaches.
export function stoneExtent(roots) {
  let r = 0;
  for (const z of roots) r = Math.max(r, Math.hypot(z[0], z[1]));
  return (r || 1) * 1.5;
}

// Sample the map on an n × n grid. Real coefficients make it symmetric, so
// only the top half is computed. Yields after each row, so a caller can spread
// the work over several frames.
export function* sampleStone(map, extent, n) {
  const root = new Int8Array(n * n).fill(-1);
  const gain = new Float32Array(n * n); // log10(radius), clamped
  const at = i => (2 * i / (n - 1) - 1) * extent;
  const half = Math.ceil(n / 2);
  const twin = map.roots.map(z => {
    let best = 0, d = Infinity;
    map.roots.forEach((q, k) => { const e = Math.hypot(q[0] - z[0], q[1] + z[1]); if (e < d) { d = e; best = k; } });
    return best;
  });
  for (let y = 0; y < half; y++) {
    for (let x = 0; x < n; x++) {
      const re = at(x), im = -at(y);
      if (re * re + im * im > extent * extent * 1.03) continue; // outside the disc
      const hit = map.probe(re, im);
      const g = Math.max(-1.2, Math.min(9, Math.log10(Math.max(hit.radius, 1e-9))));
      root[y * n + x] = hit.root;
      gain[y * n + x] = g;
      const m = n - 1 - y;
      root[m * n + x] = hit.root < 0 ? -1 : twin[hit.root];
      gain[m * n + x] = g;
    }
    yield y;
  }
  return { n, root, gain, extent };
}

// Colour of a mineral at a given number of digits, 0 at the rim.
function shade(k, digits) {
  const t = Math.min(1, Math.pow(digits / DEEPEST, 0.55));
  const s = MINERALS[k].stops, p = t * (s.length - 1), i = Math.min(s.length - 2, Math.floor(p)), f = p - i;
  return [0, 1, 2].map(j => s[i][j] + (s[i + 1][j] - s[i][j]) * f);
}
const FINE = 4; // thin bands per digit

// Paint samples into an RGBA buffer of size w × w.
export function paintStone(samples, minerals, vertices, out, w) {
  const { n, root, gain } = samples;
  const tables = minerals.map(k => Array.from({ length: (DEEPEST + 1) * FINE + 1 }, (_, b) => {
    // thin bands alternate, and each whole digit steps the colour
    const whole = Math.floor(b / FINE), part = b % FINE;
    const c = shade(k, whole + 0.3 + part * 0.12);
    const lift = whole < DEEPEST ? (part % 2 ? 1.07 : 0.96) : 1;
    return c.map(v => Math.min(255, v * lift));
  }));
  const scale = (n - 1) / (w - 1), mid = (w - 1) / 2, rim = mid - 0.5;
  for (let y = 0; y < w; y++) {
    const gy = y * scale, y0 = Math.min(n - 2, gy | 0), fy = gy - y0;
    for (let x = 0; x < w; x++) {
      const o = (y * w + x) * 4;
      const edge = rim - Math.hypot(x - mid, y - mid);
      if (edge <= 0) { out[o + 3] = 0; continue; }
      const gx = x * scale, x0 = Math.min(n - 2, gx | 0), fx = gx - x0;
      const a = y0 * n + x0, b = a + 1, c = a + n, d = c + 1;
      const g = (gain[a] * (1 - fx) + gain[b] * fx) * (1 - fy) + (gain[c] * (1 - fx) + gain[d] * fx) * fy;
      let r;
      if (g > 0) {
        // the owner of this point is the nearest sampled corner that has one
        const near = fy < 0.5 ? (fx < 0.5 ? [a, b, c, d] : [b, a, d, c]) : (fx < 0.5 ? [c, d, a, b] : [d, c, b, a]);
        r = -1;
        for (const q of near) if (root[q] >= 0) { r = root[q]; break; }
      } else r = -1;
      let R, G, B;
      if (r >= 0) {
        const digits = Math.min(DEEPEST + 0.99, g * vertices);
        const col = tables[r][(digits * FINE) | 0];
        const line = digits > 0.5 && digits < DEEPEST && digits - Math.floor(digits) < 0.04 * Math.min(1.5, 1 + digits / 8) ? 26 : 0;
        R = col[0] + line; G = col[1] + line; B = col[2] + line;
      } else {
        const depth = Math.min(1, -g / 1.05);
        const band = ((-g * 22) | 0) % 2;
        const v = 104 - Math.pow(depth, 0.7) * 62 + (band ? 5 : 0);
        R = v + 1; G = v; B = v - 4;
      }
      if (edge < 3) { const k = 0.72; R *= k; G *= k; B *= k; }
      out[o] = R; out[o + 1] = G; out[o + 2] = B;
      out[o + 3] = edge < 1 ? edge * 255 : 255;
    }
  }
  return out;
}
