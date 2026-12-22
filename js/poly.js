// Reading a typed equation. Everything here is exact: coefficients are
// fractions {n, d} of BigInts, so 0.1x is one tenth and a repeated factor can
// be found and removed for certain.

export const MAX_DEGREE = 12;

const gcdInt = (a, b) => { a = a < 0n ? -a : a; b = b < 0n ? -b : b; while (b) [a, b] = [b, a % b]; return a; };
export const frac = (n, d = 1n) => {
  if (d < 0n) { n = -n; d = -d; }
  const g = gcdInt(n, d) || 1n;
  return { n: n / g, d: d / g };
};
const fAdd = (a, b) => frac(a.n * b.d + b.n * a.d, a.d * b.d);
const fMul = (a, b) => frac(a.n * b.n, a.d * b.d);
const fDiv = (a, b) => frac(a.n * b.d, a.d * b.n);
const fNeg = a => ({ n: -a.n, d: a.d });
const ZERO = frac(0n), ONE = frac(1n);

const trim = p => { const q = [...p]; while (q.length > 1 && q[q.length - 1].n === 0n) q.pop(); return q; };
const pAdd = (a, b) => trim(Array.from({ length: Math.max(a.length, b.length) }, (_, i) => fAdd(a[i] || ZERO, b[i] || ZERO)));
const pNeg = a => a.map(fNeg);
const pMul = (a, b) => {
  if (a.length + b.length - 2 > MAX_DEGREE) throw new Error(`This page stops at degree ${MAX_DEGREE}`);
  const out = Array(a.length + b.length - 1).fill(ZERO);
  a.forEach((x, i) => b.forEach((y, j) => { out[i + j] = fAdd(out[i + j], fMul(x, y)); }));
  return trim(out);
};
const pDivMod = (a, b) => {
  let r = trim(a);
  const q = Array(Math.max(1, r.length - b.length + 1)).fill(ZERO);
  while (r.length >= b.length && !(r.length === 1 && r[0].n === 0n)) {
    const f = fDiv(r[r.length - 1], b[b.length - 1]), at = r.length - b.length;
    q[at] = f;
    r = trim(r.map((c, i) => (i >= at ? fAdd(c, fNeg(fMul(f, b[i - at]))) : c)).slice(0, -1).concat(r.length === 1 ? [ZERO] : []));
  }
  return [trim(q), r];
};
const pDerivative = p => (p.length < 2 ? [ZERO] : trim(p.slice(1).map((c, i) => fMul(c, frac(BigInt(i + 1))))));
const isZero = p => p.length === 1 && p[0].n === 0n;

const SUPERS = '⁰¹²³⁴⁵⁶⁷⁸⁹';

// text -> array of fractions, low degree first. Throws an Error whose message
// is meant to be read by the person typing.
export function parseEquation(text) {
  let s = String(text).trim();
  if (!s) throw new Error('Type an equation, like x^5 - x - 1 = 0');
  s = s.replace(/[\u2212\u2013\u2014]/g, '-').replace(/[×·⋅]/g, '*').replace(/÷/g, '/').replace(/\*\*/g, '^')
    .replace(/[⁰¹²³⁴⁵⁶⁷⁸⁹]+/g, m => '^' + [...m].map(c => SUPERS.indexOf(c)).join(''));
  const sides = s.split('=');
  if (sides.length > 2) throw new Error('Use one equals sign');
  const letters = [...new Set((s.match(/[a-z]/gi) || []).map(c => c.toLowerCase()))];
  if (/[a-z]{2,}/i.test(s)) throw new Error('Only numbers, one letter, and + - * / ^ ( ) work here');
  if (letters.length > 1) throw new Error(`Use one unknown. This has ${letters.slice(0, 3).join(' and ')}`);

  const read = side => {
    const tokens = side.match(/\d+\.?\d*|\.\d+|[a-z]|[-+*/^()]|\S/gi) || [];
    if (!tokens.length) throw new Error('One side of the equals sign is empty');
    let i = 0;
    const sum = () => {
      let sign = 1;
      while (tokens[i] === '+' || tokens[i] === '-') if (tokens[i++] === '-') sign = -sign;
      let left = product();
      if (sign < 0) left = pNeg(left);
      while (tokens[i] === '+' || tokens[i] === '-') {
        const minus = tokens[i++] === '-';
        // allow x + -3
        let flip = minus;
        while (tokens[i] === '+' || tokens[i] === '-') if (tokens[i++] === '-') flip = !flip;
        const right = product();
        left = pAdd(left, flip ? pNeg(right) : right);
      }
      return left;
    };
    const product = () => {
      let left = power();
      for (;;) {
        const t = tokens[i];
        if (t === '*') { i++; left = pMul(left, signed()); }
        else if (t === '/') {
          i++;
          const by = signed();
          if (by.length > 1) throw new Error('Dividing by the unknown makes it something other than a polynomial');
          if (by[0].n === 0n) throw new Error('That divides by zero');
          left = left.map(c => fDiv(c, by[0]));
        } else if (t !== undefined && (/^[\d.a-z(]/i.test(t))) left = pMul(left, power());
        else return left;
      }
    };
    const signed = () => {
      let sign = 1;
      while (tokens[i] === '+' || tokens[i] === '-') if (tokens[i++] === '-') sign = -sign;
      const p = power();
      return sign < 0 ? pNeg(p) : p;
    };
    const power = () => {
      const base = atom();
      if (tokens[i] !== '^') return base;
      i++;
      const e = tokens[i] === '^' ? null : signed();
      if (!e || e.length > 1 || e[0].d !== 1n || e[0].n < 0n) throw new Error('Powers have to be whole numbers, like x^3');
      if (e[0].n > BigInt(MAX_DEGREE) && base.length > 1) throw new Error(`This page stops at degree ${MAX_DEGREE}`);
      if (e[0].n > 64n) throw new Error('That power is too big for this page');
      let out = [ONE];
      for (let k = 0n; k < e[0].n; k++) out = pMul(out, base);
      return out;
    };
    const atom = () => {
      const t = tokens[i++];
      if (t === undefined) throw new Error('The equation stops in the middle');
      if (t === '(') {
        const inner = sum();
        if (tokens[i++] !== ')') throw new Error('A bracket is not closed');
        return inner;
      }
      if (/^[a-z]$/i.test(t)) return [ZERO, ONE];
      if (/^[\d.]/.test(t)) {
        if (t.length > 40) throw new Error('That number is too long for this page');
        const [whole, part = ''] = t.split('.');
        return [frac(BigInt((whole || '0') + part), 10n ** BigInt(part.length))];
      }
      throw new Error(t === ')' ? 'There is a closing bracket with nothing to close' : `I can't read "${t}" here`);
    };
    const out = sum();
    if (i < tokens.length) throw new Error(tokens[i] === ')' ? 'There is a closing bracket with nothing to close' : `I can't read "${tokens[i]}" here`);
    return out;
  };

  const p = sides.length === 2 ? pAdd(read(sides[0]), pNeg(read(sides[1]))) : read(sides[0]);
  if (isZero(p)) throw new Error('Both sides are the same, so every number is a root');
  if (p.length === 1) throw new Error(letters.length ? 'The unknown cancels out, and what is left has no roots' : 'There is no unknown in this. Try x^2 = 2');
  return p;
}

// Whole-number coefficients with no common factor and a positive leading one.
function primitive(p) {
  let l = 1n;
  for (const c of p) l = (l / gcdInt(l, c.d)) * c.d;
  let ints = p.map(c => c.n * (l / c.d));
  let g = 0n;
  for (const v of ints) g = gcdInt(g, v);
  if (ints[ints.length - 1] < 0n) g = -g;
  return ints.map(v => v / g);
}

// Everything the solver needs from an equation. A repeated root defeats the
// series (and Newton's method slows to a crawl on one), so shared factors with
// the derivative are divided out. That leaves every root in place, once each.
export function prepare(p) {
  let a = p, b = pDerivative(p);
  while (!isZero(b)) [a, b] = [b, pDivMod(a, b)[1]];
  const repeated = a.length > 1;
  const simple = primitive(repeated ? pDivMod(p, a)[0] : p);
  const top = simple.reduce((m, v) => { const w = v < 0n ? -v : v; return w > m ? w : m; }, 0n);
  // scale into the range of ordinary numbers without losing precision
  const numbers = simple.map(v => {
    const shift = BigInt(Math.max(0, top.toString(2).length - 1000));
    return Number(v >> shift) / Number(top >> shift);
  });
  return { exact: simple.map(v => ({ n: v, d: 1n })), numbers, repeated, degree: simple.length - 1 };
}

// If the number near a root is a fraction that satisfies the equation exactly,
// return it as text.
export function exactRoot(exact, value) {
  if (!Number.isFinite(value) || Math.abs(value) > 1e12) return null;
  let h0 = 1n, h1 = 0n, k0 = 0n, k1 = 1n, x = value;
  for (let i = 0; i < 24; i++) {
    const a = BigInt(Math.floor(x));
    [h0, h1] = [a * h0 + h1, h0];
    [k0, k1] = [a * k0 + k1, k0];
    if (k0 > 1000000n) return null;
    // p(h/k) k^n = 0 in whole numbers
    let sum = 0n;
    for (let j = exact.length - 1; j >= 0; j--) sum = sum * h0 + exact[j].n * k0 ** BigInt(exact.length - 1 - j);
    // 5.99999 passes 5 on its way to 6, and 5 may be a root as well
    const close = Math.abs(Number(h0) / Number(k0) - value) <= 1e-6 * (1 + Math.abs(value));
    if (sum === 0n && close) return (h0 < 0n ? '−' : '') + (h0 < 0n ? -h0 : h0) + (k0 === 1n ? '' : '/' + k0);
    const rest = x - Number(a);
    if (rest < 1e-12) return null;
    x = 1 / rest;
  }
  return null;
}

// Fractions -> "x⁵ − x − 1"
export function polyToText(p, { plain = false } = {}) {
  const sup = n => (plain ? '^' + n : [...String(n)].map(c => SUPERS[c]).join(''));
  const minus = plain ? '-' : '−';
  let s = '';
  for (let i = p.length - 1; i >= 0; i--) {
    const { n, d } = p[i];
    if (n === 0n) continue;
    const abs = n < 0n ? -n : n;
    const num = d === 1n ? String(abs) : asDecimal(abs, d);
    const body = (i === 0 || num !== '1' ? num : '') + (i === 0 ? '' : 'x' + (i > 1 ? sup(i) : ''));
    s += s ? ` ${n < 0n ? minus : '+'} ${body}` : (n < 0n ? minus : '') + body;
  }
  return s || '0';
}
function asDecimal(n, d) {
  let t = d, twos = 0, fives = 0;
  while (t % 2n === 0n) { t /= 2n; twos++; }
  while (t % 5n === 0n) { t /= 5n; fives++; }
  if (t !== 1n) return `(${n}/${d})`;
  const places = Math.max(twos, fives);
  const text = (n * 10n ** BigInt(places) / d).toString().padStart(places + 1, '0');
  return text.slice(0, -places) + '.' + text.slice(-places);
}
