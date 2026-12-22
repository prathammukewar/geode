// Solving p(x) = 0 with the hyper-Catalan series.
//
// Pick a starting point a and write p(a + y) = c0 + c1 y + c2 y² + ... With
// r = -c0/c1 and t_k = -c_k r^(k-1) / c1, the root is
//     x = a + r · S[t2, t3, ...]
// where S = Σ C_m t^m runs over every subdigon (Wildberger and Rubine 2025).
// Grouping S by polygon size, the pictures on an n-gon carry r^(n-1), so
// adding up polygon sizes in order is the Taylor series of the inverse
// function of p, taken at p(a) and evaluated at 0. Two facts follow, and the
// page leans on both:
//   - The bare edge alone (n = 2) is one step of Newton's method. Stopping at
//     n-gons gives a method whose number of correct digits grows n-fold per pass.
//   - The sum converges exactly when 0 is closer to p(a) than the nearest
//     branch point of that inverse, which sits at a critical value of p.
//
// Complex numbers are [re, im] pairs. Coefficients run low to high.

const cAdd = (a, b) => [a[0] + b[0], a[1] + b[1]];
const cSub = (a, b) => [a[0] - b[0], a[1] - b[1]];
const cMul = (a, b) => [a[0] * b[0] - a[1] * b[1], a[0] * b[1] + a[1] * b[0]];
const cDiv = (a, b) => {
  const d = b[0] * b[0] + b[1] * b[1];
  return [(a[0] * b[0] + a[1] * b[1]) / d, (a[1] * b[0] - a[0] * b[1]) / d];
};
const cAbs = a => Math.hypot(a[0], a[1]);

export function evalAt(coeffs, z) {
  let r = [0, 0];
  for (let k = coeffs.length - 1; k >= 0; k--) {
    r = [r[0] * z[0] - r[1] * z[1] + coeffs[k], r[0] * z[1] + r[1] * z[0]];
  }
  return r;
}

export const derivative = coeffs => coeffs.slice(1).map((c, i) => c * (i + 1));

// Every root by Durand–Kerner, polished with Newton. The page uses these to
// label the picture and to pick a rounded starting point near each root. The
// digits it shows come from the series alone.
export function allRoots(coeffs) {
  const c = [...coeffs];
  while (c.length > 1 && c[c.length - 1] === 0) c.pop();
  const d = c.length - 1;
  if (d < 1) return [];
  const a = c.map(v => v / c[d]);
  let bound = 0;
  for (let k = 0; k < d; k++) bound = Math.max(bound, Math.pow(Math.abs(a[k]), 1 / (d - k)));
  let roots = [];
  for (let i = 0; i < d; i++) {
    const ang = (2 * Math.PI * i) / d + 0.4;
    roots.push([(bound || 1) * Math.cos(ang), (bound || 1) * Math.sin(ang)]);
  }
  for (let iter = 0; iter < 500; iter++) {
    let moved = 0;
    for (let i = 0; i < d; i++) {
      let den = [1, 0];
      for (let j = 0; j < d; j++) if (j !== i) den = cMul(den, cSub(roots[i], roots[j]));
      if (cAbs(den) === 0) { roots[i] = [roots[i][0] + 1e-6, roots[i][1] + 1e-6]; moved = 1; continue; }
      const step = cDiv(evalAt(a, roots[i]), den);
      roots[i] = cSub(roots[i], step);
      moved = Math.max(moved, cAbs(step) / Math.max(1e-300, cAbs(roots[i]) || 1));
    }
    if (moved < 1e-15) break;
  }
  const da = derivative(a);
  return roots.map(z => {
    for (let i = 0; i < 3; i++) {
      const slope = evalAt(da, z);
      if (cAbs(slope) < 1e-12) break;
      z = cSub(z, cDiv(evalAt(a, z), slope));
    }
    // real coefficients: a root this close to the real axis is on it
    return Math.abs(z[1]) < 1e-9 * Math.max(1, Math.abs(z[0])) ? [z[0], 0] : z;
  });
}

// Taylor coefficients of p(a + y), for complex a.
export function shiftAt(coeffs, a) {
  const q = coeffs.map(c => [c, 0]);
  for (let i = 0; i < q.length; i++) {
    for (let j = q.length - 2; j >= i; j--) q[j] = cAdd(q[j], cMul(a, q[j + 1]));
  }
  return q;
}

// The same coefficients from exact fractions and a start written in decimals,
// worked out to 400 bits first. Big coefficients nearly cancel close to a root,
// and doubles would leave noise where the true value is 0.
export function shiftExactly(fractions, start) {
  const bits = 400n, one = 1n << bits;
  const fixed = f => (f.n * one) / f.d;
  const [x, y] = start.map(v => fixed(decimalFraction(v)));
  const q = fractions.map(f => [fixed(f), 0n]);
  for (let i = 0; i < q.length; i++) {
    for (let j = q.length - 2; j >= i; j--) {
      const [u, v] = q[j + 1];
      q[j] = [q[j][0] + ((x * u - y * v) >> bits), q[j][1] + ((x * v + y * u) >> bits)];
    }
  }
  const abs = v => (v < 0n ? -v : v);
  // drop what is only the rounding of the last bits, then scale back down
  const plain = v => (abs(v) >> 120n === 0n ? 0 : Number(v >> 80n) * 2 ** -320);
  return q.map(z => z.map(plain));
}

// r and the t values at a starting point. Returns null where p'(a) = 0, the
// one kind of place the series cannot start.
export function geometricForm(coeffs, a, q = shiftAt(coeffs, a)) {
  if (cAbs(q[1]) === 0) return null;
  const r = cDiv([-q[0][0], -q[0][1]], q[1]);
  const ts = {};
  let power = r;
  for (let k = 2; k < q.length; k++) {
    if (cAbs(q[k]) !== 0) ts[k] = cDiv(cMul([-q[k][0], -q[k][1]], power), q[1]);
    power = cMul(power, r);
  }
  return { r, ts };
}

// S split by polygon size: entry i is the total of every subdigon on an
// (i + 2)-gon. Uses S = 1 + Σ t_k S^k one size at a time, which gives the same
// numbers as summing C_m t^m over types (the tests check that).
export function bySize(ts, maxVertices) {
  const ks = Object.keys(ts).map(Number);
  const top = Math.max(1, ...ks);
  const pow = Array.from({ length: top + 1 }, () => [[1, 0]]);
  const s = pow[1];
  for (let d = 1; d <= maxVertices - 2; d++) {
    let sum = [0, 0];
    for (const k of ks) if (d - k + 1 >= 0) sum = cAdd(sum, cMul(ts[k], pow[k][d - k + 1]));
    s[d] = sum;
    for (let k = 2; k <= top; k++) {
      let z = [0, 0];
      for (let i = 0; i <= d; i++) z = cAdd(z, cMul(pow[k - 1][i], s[d - i]));
      pow[k][d] = z;
    }
  }
  return s.slice(0, Math.max(1, maxVertices - 1));
}

// How many pictures each polygon size contributes when only the face sizes in
// ks are allowed.
export function picturesBySize(ks, maxVertices) {
  const ones = Object.fromEntries(ks.map(k => [k, [1, 0]]));
  return bySize(ones, maxVertices).map(z => Math.round(z[0]));
}

/* ---------- where the sum converges ---------- */

// Everything about p that the map needs, prepared once. probe(re, im) then
// answers for a single starting point:
//   radius  the sum by polygon size converges when this is above 1, and each
//           larger size divides the error by about this much
//   root    index into roots of the one it converges to, or -1
export function makeMap(coeffs) {
  const n = coeffs.length;
  const roots = allRoots(coeffs);
  const second = derivative(derivative(coeffs));
  const crits = allRoots(derivative(coeffs)).map(z => ({
    z, w: evalAt(coeffs, z), bend: cAbs(evalAt(second, z)) / 2,
  }));

  // follow the solution u of p(u) = w from u = a along a straight line of
  // values, from p(a) to (tr, ti), stopping a fraction `gap` short of the end
  let ur = 0, ui = 0;
  function follow(ar, ai, wr, wi, tr, ti, steps, gap) {
    ur = ar; ui = ai;
    let done = 0;
    for (let j = 1; j <= steps; j++) {
      const left = 1 - j / steps;
      const s = (1 - left * left) * (1 - gap);
      const gr = wr + s * (tr - wr), gi = wi + s * (ti - wi);
      for (let it = 0; it < 4; it++) {
        let pr = coeffs[n - 1], pi = 0, dr = 0, di = 0;
        for (let k = n - 2; k >= 0; k--) {
          const xr = dr * ur - di * ui + pr, xi = dr * ui + di * ur + pi;
          dr = xr; di = xi;
          const yr = pr * ur - pi * ui + coeffs[k], yi = pr * ui + pi * ur;
          pr = yr; pi = yi;
        }
        const er = pr - gr, ei = pi - gi, m = dr * dr + di * di;
        if (m === 0) break;
        const sr = (er * dr + ei * di) / m, si = (ei * dr - er * di) / m;
        ur -= sr; ui -= si;
        if (sr * sr + si * si < 1e-18 * (ur * ur + ui * ui + 1e-12)) break;
      }
      done = s;
    }
    return done;
  }

  const order = crits.map((_, i) => i);
  const dist = new Float64Array(crits.length);
  function probe(ar, ai) {
    let wr = coeffs[n - 1], wi = 0;
    for (let k = n - 2; k >= 0; k--) {
      const yr = wr * ar - wi * ai + coeffs[k];
      wi = wr * ai + wi * ar;
      wr = yr;
    }
    const size = Math.hypot(wr, wi);
    if (size < 1e-14) return { radius: Infinity, root: nearest(ar, ai) };
    for (let i = 0; i < crits.length; i++) dist[i] = Math.hypot(crits[i].w[0] - wr, crits[i].w[1] - wi);
    order.sort((x, y) => dist[x] - dist[y]);
    let radius = Infinity;
    const gap = 1e-3;
    for (const i of order) {
      const c = crits[i];
      if (dist[i] === 0) return { radius: 0, root: -1 };
      follow(ar, ai, wr, wi, c.w[0], c.w[1], 14, gap);
      // a critical value only stops the sum if this branch really runs into it
      const reach = 3 * Math.sqrt((gap * dist[i]) / Math.max(c.bend, 1e-12));
      if (Math.hypot(ur - c.z[0], ui - c.z[1]) <= reach) { radius = dist[i] / size; break; }
    }
    if (!(radius > 1)) return { radius, root: -1 };
    follow(ar, ai, wr, wi, 0, 0, 10, 0);
    return { radius, root: nearest(ur, ui) };
  }
  function nearest(re, im) {
    let best = 0, bestD = Infinity;
    for (let i = 0; i < roots.length; i++) {
      const d = Math.hypot(roots[i][0] - re, roots[i][1] - im);
      if (d < bestD) { bestD = d; best = i; }
    }
    return best;
  }
  return { coeffs, roots, crits, probe };
}

// The roundest number from which the sum reaches the given root quickly.
export function pickStart(map, rootIndex) {
  const [re, im] = map.roots[rootIndex];
  const size = Math.max(Math.hypot(re, im), 1e-6);
  let fallback = null;
  for (const want of [6, 2.5, 1.2]) {
    for (let e = Math.ceil(Math.log10(size)); e >= Math.ceil(Math.log10(size)) - 7; e--) {
      for (const lead of [1, 0.5, 0.2]) {
        const unit = lead * Math.pow(10, e);
        const round = v => +(Math.round(v / unit) * unit).toPrecision(9);
        const near = [round(re), im === 0 ? 0 : round(im)];
        // a start that already is the root would leave the series nothing to do
        for (const a of [near, [+(near[0] + unit).toPrecision(9), near[1]], [+(near[0] - unit).toPrecision(9), near[1]]]) {
          const hit = map.probe(a[0], a[1]);
          if (hit.root !== rootIndex || !Number.isFinite(hit.radius)) { if (a === near && hit.radius !== Infinity) break; continue; }
          if (hit.radius >= want) return a;
          if (!fallback) fallback = a;
          break;
        }
      }
    }
  }
  return fallback || [re, im];
}

/* ---------- hundreds of digits ---------- */

// The same passes in fixed point with BigInt, so the digits are not capped at
// the 16 a normal number holds. Coefficients are exact fractions {n, d} and a
// start is [re, im] as decimal strings or numbers.
export function solveDigits(fractions, start, { vertices = 10, maxDigits = 1000, near = null } = {}) {
  const bits = BigInt(Math.ceil((maxDigits * 1.15 + 40) * 3.3219281));
  const half = 1n << (bits - 1n);
  const fix = v => (v + half) >> bits;
  const mul = (a, b) => [fix(a[0] * b[0] - a[1] * b[1]), fix(a[0] * b[1] + a[1] * b[0])];
  const add = (a, b) => [a[0] + b[0], a[1] + b[1]];
  const neg = a => [-a[0], -a[1]];
  const div = (a, b) => {
    const m = b[0] * b[0] + b[1] * b[1];
    return [((a[0] * b[0] + a[1] * b[1]) << bits) / m, ((a[1] * b[0] - a[0] * b[1]) << bits) / m];
  };
  const coeffs = fractions.map(f => [(f.n << bits) / f.d, 0n]);
  const toFixed = v => { const f = decimalFraction(v); return (f.n << bits) / f.d; };
  const zero = z => z[0] === 0n && z[1] === 0n;

  function pass(a, size) {
    const q = coeffs.map(c => [c[0], c[1]]);
    for (let i = 0; i < q.length; i++) {
      for (let j = q.length - 2; j >= i; j--) q[j] = add(q[j], mul(a, q[j + 1]));
    }
    if (zero(q[0]) || zero(q[1])) return a;
    const r = div(neg(q[0]), q[1]);
    const top = q.length - 1;
    const t = [];
    let power = r;
    for (let k = 2; k <= top; k++) { t[k] = div(mul(neg(q[k]), power), q[1]); power = mul(power, r); }
    const one = [1n << bits, 0n];
    const pow = Array.from({ length: top + 1 }, () => [one]);
    const s = pow[1];
    for (let d = 1; d <= size - 2; d++) {
      let sum = [0n, 0n];
      for (let k = 2; k <= top; k++) if (d - k + 1 >= 0) sum = add(sum, mul(t[k], pow[k][d - k + 1]));
      s[d] = sum;
      for (let k = 2; k <= top; k++) {
        let z = [0n, 0n];
        for (let i = 0; i <= d; i++) z = add(z, mul(pow[k - 1][i], s[d - i]));
        pow[k][d] = z;
      }
    }
    return add(a, mul(r, s.reduce(add)));
  }

  // correct digits of x against y, relative to the size of y
  const digitsOf = v => (v < 0n ? -v : v).toString().length;
  const size = z => (z[0] < 0n ? -z[0] : z[0]) + (z[1] < 0n ? -z[1] : z[1]);
  const right = (x, y) => {
    const gap = size([x[0] - y[0], x[1] - y[1]]);
    if (gap === 0n) return maxDigits;
    return Math.max(0, Math.min(maxDigits, digitsOf(size(y)) - digitsOf(gap)));
  };

  let a = [toFixed(start[0]), toFixed(start[1])];
  // the reference is the same iteration taken until it stops moving. Begin it
  // at the root the map promises when that is known.
  let ref = near ? [toFixed(near[0]), toFixed(near[1])] : a;
  for (let i = 0; i < 60; i++) {
    const next = pass(ref, 8);
    const still = size([next[0] - ref[0], next[1] - ref[1]]);
    ref = next;
    if (still < (1n << 24n)) break;
    if (digitsOf(ref[0]) > Number(bits)) return null; // ran away
  }
  const passes = [];
  for (let i = 1; i <= 14; i++) {
    a = pass(a, vertices);
    const digits = right(a, ref);
    passes.push(digits);
    if (digits >= maxDigits * 0.6) break;
  }
  const show = Math.max(1, passes[passes.length - 1]);
  const scale = size(ref);
  // a part this small is rounding dust around an exact zero
  const part = v => ((v < 0n ? -v : v) < (1n << 40n) ? '0' : fixedToString(v, bits, show, scale));
  return { passes, capped: show >= maxDigits, lead: leadOf(scale, bits), re: part(ref[0]), im: part(ref[1]) };
}

// v / 2^bits in decimal, cut (not rounded) after `digits` significant digits
// counted from the leading digit of `scale`.
function fixedToString(v, bits, digits, scale) {
  const places = Math.max(0, digits - leadOf(scale, bits));
  const abs = v < 0n ? -v : v;
  const scaled = (abs * 10n ** BigInt(places)) >> bits;
  const text = scaled.toString().padStart(places + 1, '0');
  const whole = text.slice(0, text.length - places), frac = text.slice(text.length - places);
  return (v < 0n ? '−' : '') + whole + (places ? '.' + frac : '');
}
// How many digits sit before the decimal point (negative: zeros after it).
function leadOf(v, bits) {
  const one = 1n << bits;
  if (v >= one) return (v / one).toString().length;
  let zeros = 0;
  for (let x = v; x > 0n && x * 10n < one; x *= 10n) zeros++;
  return -zeros;
}

// "1.25", 1.25 or "-3e-2" as an exact fraction
export function decimalFraction(v) {
  const m = String(v).trim().replace('−', '-').match(/^([+-]?)(\d*)\.?(\d*)(?:e([+-]?\d+))?$/i);
  if (!m || !(m[2] || m[3])) return { n: 0n, d: 1n };
  let n = BigInt((m[2] || '') + (m[3] || '')) * (m[1] === '-' ? -1n : 1n);
  const e = Number(m[4] || 0) - m[3].length;
  return e >= 0 ? { n: n * 10n ** BigInt(e), d: 1n } : { n, d: 10n ** BigInt(-e) };
}

/* ---------- the finite identity ---------- */

// Exact residual of the finite identity (Theorem 2 of Rubine and Mukewar) for a
// single face shape. Cut S at degree D in t, put it into 1 − α + t·α^k and
// expand with BigInt: coefficients 0..D cancel to exactly 0, and the first one
// left, at degree D+1, is the next coefficient of S.
export function residualCoeffs(k, D, count) {
  const s = [];
  for (let n = 0; n <= D; n++) s.push(count(n ? { [k]: n } : {}));
  const cap = D + 2;
  let pow = [1n];
  for (let i = 0; i < k; i++) {
    const next = Array(Math.min(cap, pow.length + s.length - 1)).fill(0n);
    for (let a = 0; a < pow.length; a++) {
      for (let b = 0; b < s.length && a + b < cap; b++) next[a + b] += pow[a] * s[b];
    }
    pow = next;
  }
  const res = Array(cap).fill(0n);
  res[0] = 1n;
  for (let n = 0; n <= D; n++) res[n] -= s[n];
  for (let n = 0; n + 1 < cap && n < pow.length; n++) res[n + 1] += pow[n];
  return res;
}
