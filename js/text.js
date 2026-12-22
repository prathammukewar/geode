// Turning numbers and links into text and back. No page access here, so the
// tests can run all of it.

import { polyToText, MAX_DEGREE } from './poly.js';
import { decimalFraction } from './solver.js';

export const MINUS = '−';

export const tidy = (v, p) => {
  if (v === 0 || Math.abs(v) < 1e-15) return '0';
  const s = Math.abs(v) >= 1e6 || Math.abs(v) < 1e-4 ? v.toExponential(Math.max(0, Math.min(3, p - 1))) : String(+v.toPrecision(p));
  return s.replace('e+', 'e').replace(/-/g, MINUS);
};
export function complexText(z, p = 5) {
  const size = Math.hypot(z[0], z[1]);
  const re = Math.abs(z[0]) < size * 1e-12 ? 0 : z[0], im = Math.abs(z[1]) < size * 1e-12 ? 0 : z[1];
  if (im === 0) return tidy(re, p);
  const i = `${tidy(Math.abs(im), p)}i`;
  return re === 0 ? (im < 0 ? MINUS : '') + i : `${tidy(re, p)} ${im < 0 ? MINUS : '+'} ${i}`;
}
// "1.2", "0.2 + 1.1i", "-i"
export function readStart(text) {
  const s = text.replace(/[\u2212\u2013\u2014]/g, '-').replace(/\s+/g, '');
  const num = '\\d+\\.?\\d*|\\.\\d+';
  const m = s.match(new RegExp(`^([+-]?(?:${num}))?(?:([+-]?)(${num})?i)?$`));
  if (!s || !m || (m[1] === undefined && !s.endsWith('i'))) return null;
  // "3i" reads as a real part followed by a bare i, so put it back together
  if (s.endsWith('i') && m[2] === '' && m[3] === undefined && m[1] !== undefined) return ['0', m[1].replace('+', '')];
  const im = s.endsWith('i') ? (m[2] === '-' ? '-' : '') + (m[3] ?? '1') : '0';
  return [(m[1] ?? '0').replace('+', ''), im];
}

// Split a decimal at the point where `digits` significant digits end.
export function cutAt(text, digits, lead) {
  const dot = text.indexOf('.');
  if (dot < 0) return text.length;
  return Math.max(0, Math.min(text.length, digits <= lead ? dot - (lead - digits) : dot + 1 + digits - lead));
}
export function readLink(hash) {
  const raw = hash.replace(/^#/, '');
  // links from the first version of the page: #q=c0_c1_..._c5&a=start&n=size
  const old = raw.match(/^q=([-\d._e]+)(?:&a=([-\d.e]+))?(?:&n=(\d+))?/);
  if (old) {
    const c = old[1].split('_').map(v => decimalFraction(v));
    if (c.length < 2 || c.length > MAX_DEGREE + 1 || c.slice(1).every(f => f.n === 0n)) return null;
    return { text: polyToText(c, { plain: true }) + ' = 0', start: old[2] ? [old[2], '0'] : null, sides: Number(old[3]) || 10 };
  }
  const m = raw.match(/^eq=(.*?)(?:&from=([-\d.e]+)(?:,([-\d.e]+))?)?(?:&sides=(\d+))?$/);
  if (!m) return null;
  let text;
  try { text = decodeURIComponent(m[1]); } catch { return null; }
  return { text, start: m[2] ? [m[2], m[3] || '0'] : null, sides: Number(m[4]) || 10 };
}
