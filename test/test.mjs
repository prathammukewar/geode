// node test/test.mjs
// No framework: every line is a claim the page makes, checked a second way.

import { readFileSync, readdirSync } from 'node:fs';
import {
  enumerateDissections, typeOf, typeKey, hyperCatalan, vertexCount, edgeCount, subdigonsOfType,
  typeVectors, centralFace, centralCount, powerCoeff, geodeEntry,
} from '../js/subdigons.js';
import {
  makeMap, pickStart, solveDigits, geometricForm, shiftAt, shiftExactly, bySize, picturesBySize, allRoots, evalAt, residualCoeffs, decimalFraction,
} from '../js/solver.js';
import { parseEquation, prepare, exactRoot, polyToText } from '../js/poly.js';
import { complexText, readStart, readLink, cutAt } from '../js/text.js';
import { dualTree, wordOf, rank, parseWords, validRotations } from '../js/words.js';
import { vertexPositions } from '../js/viz.js';
import { sampleStone, paintStone, mineralsFor, stoneExtent } from '../js/stone.js';

let ran = 0, failures = 0;
function check(name, ok, detail = '') {
  ran++;
  if (!ok) { failures++; console.log(`FAIL ${name} ${detail}`); }
}
const throwsWith = (f, part) => { try { f(); } catch (e) { return e.message.includes(part); } return false; };
let seed = 5;
const rnd = () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; };
const cmul = (a, b) => [a[0] * b[0] - a[1] * b[1], a[0] * b[1] + a[1] * b[0]];
const eq = text => prepare(parseEquation(text));

/* ---------- counting pictures ---------- */
// all cuttings of an n-gon: the little Schröder numbers
for (const [n, total] of Object.entries({ 2: 1, 3: 1, 4: 3, 5: 11, 6: 45, 7: 197, 8: 903 })) {
  check(`${total} ways to cut a ${n}-gon`, enumerateDissections(+n).length === total);
}
// every mix on up to 8 sides against the closed formula
for (let n = 3; n <= 8; n++) {
  const tally = new Map();
  for (const d of enumerateDissections(n)) { const k = typeKey(typeOf(d)); tally.set(k, (tally.get(k) || 0) + 1); }
  for (const [key, count] of tally) {
    const m = Object.fromEntries(key.split(',').map(p => p.split(':').map(Number)));
    check(`C[${key}]`, hyperCatalan(m) === BigInt(count) && vertexCount(m) === n, `${hyperCatalan(m)} vs ${count}`);
  }
}
check('Catalan numbers from triangles', [1, 2, 5, 14, 42].every((c, i) => hyperCatalan({ 2: i + 1 }) === BigInt(c)));

/* ---------- the papers ---------- */
// Theorem 5: 21 cuttings of a hexagon split 12 and 9 by the piece at the roof
{
  const m = { 2: 2, 3: 1 }, list = subdigonsOfType(m), n = vertexCount(m);
  const at = s => list.filter(d => centralFace(d, n).length === s).length;
  check('12 triangles and 9 quadrilaterals at the roof', list.length === 21 && at(3) === 12 && at(4) === 9);
  check('Theorem 5 formula', centralCount(m, 2) === 12n && centralCount(m, 3) === 9n && edgeCount(m) === 8);
}
// Theorem 6: coefficients of S^r count pictures with an extra piece at the roof
for (const [r, m] of [[2, { 2: 2 }], [2, { 3: 1 }], [3, { 2: 1 }], [3, { 2: 2 }], [3, { 3: 1 }], [4, { 2: 1 }]]) {
  const big = { ...m, [r]: (m[r] || 0) + 1 }, n = vertexCount(big);
  check(`Theorem 6, r = ${r}, ${typeKey(m)}`, powerCoeff(r, m) === BigInt(subdigonsOfType(big).filter(d => centralFace(d, n).length === r + 1).length));
}
// the finite identity: zeros through the cut, then the next coefficient
for (const [k, D] of [[2, 1], [2, 5], [2, 9], [3, 4], [4, 4]]) {
  const left = residualCoeffs(k, D, hyperCatalan);
  check(`identity for shape ${k} cut at ${D}`, left.slice(0, D + 1).every(c => c === 0n) && left[D + 1] === hyperCatalan({ [k]: D + 1 }));
}
// words: one picture has rank −1 and one reading; n in a row have n
{
  const words = [];
  for (let n = 2; n <= 6; n++) for (const d of enumerateDissections(n)) words.push(wordOf(dualTree(d, n)));
  check('every picture is a word of rank −1', words.every(w => rank(w) === -1 && parseWords(w).ok && parseWords(w).count === 1));
  check('one word, one reading', words.every(w => validRotations(w, 1).length === 1));
  let bad = 0;
  for (let i = 0; i < 200; i++) {
    const n = 2 + (i % 3), run = Array.from({ length: n }, () => words[Math.floor(rnd() * words.length)]).flat();
    if (validRotations(run, n).length !== n) bad++;
  }
  check('n words, n readings', bad === 0, `${bad} of 200`);
  check('a triangle reads 2 0 0', wordOf(dualTree([[0, 1, 2]], 3)).join(' ') === '2 0 0');
}
// the Geode, against the closed formula for two shapes and the values printed
// in arXiv:2508.10245 for three
{
  const f = k => { let r = 1n; for (let i = 2n; i <= BigInt(k); i++) r *= i; return r; };
  const closed = (a, b) => f(2 * a + 3 * b + 3) / (BigInt(2 * a + 2 * b + 3) * BigInt(a + b + 1) * f(a + 2 * b + 2) * f(a) * f(b));
  let ok = true;
  for (let a = 0; a < 7; a++) for (let b = 0; b < 7; b++) if (geodeEntry(a, b) !== closed(a, b)) ok = false;
  check('Geode, two shapes', ok);
  check('Geode, three shapes', geodeEntry(1, 1, 1) === 319n && geodeEntry(2, 2, 2) === 669123n && geodeEntry(4, 7, 8) === 11258614474275030033600n);
}

/* ---------- the series as a solver ---------- */
// adding by polygon size is the sum of C_m t^m over types
{
  const ts = { 2: [0.03, 0.01], 3: [-0.02, 0.004], 5: [0.001, 0] };
  const totals = Array.from({ length: 11 }, () => [0, 0]);
  for (const m of typeVectors([2, 3, 5], 12)) {
    let v = [Number(hyperCatalan(m)), 0];
    for (const k in m) for (let j = 0; j < m[k]; j++) v = cmul(v, ts[k]);
    const i = vertexCount(m) - 2;
    totals[i] = [totals[i][0] + v[0], totals[i][1] + v[1]];
  }
  check('bySize matches the sum over types', bySize(ts, 12).every((z, i) => Math.hypot(z[0] - totals[i][0], z[1] - totals[i][1]) < 1e-15));
  check('pictures per size', picturesBySize([2, 3, 4, 5], 6).join() === '1,1,3,11,45');
}
// stopping at two sides is Newton's method, at three Chebyshev's
{
  const c = [-5, -2, 0, 1], a = 2.3, p = evalAt(c, [a, 0])[0], d = 3 * a * a - 2, dd = 6 * a;
  const step = n => { const g = geometricForm(c, [a, 0]); return a + g.r[0] * bySize(g.ts, n).reduce((s, z) => s + z[0], 0); };
  check('two sides is Newton', Math.abs(step(2) - (a - p / d)) < 1e-14);
  check('three sides is Chebyshev', Math.abs(step(3) - (a - (p / d) * (1 + (p * dd) / (2 * d * d)))) < 1e-14);
}
// the map: where it says the sum converges it does, to the root it names, and
// where it says rock the totals grow
{
  let tried = 0, wrongRoot = 0, wrongGrowth = 0;
  while (tried < 400) {
    const c = Array.from({ length: 3 + Math.floor(rnd() * 5) }, () => Math.round(rnd() * 12 - 6));
    if (!c[c.length - 1] || !c[0]) continue;
    const map = makeMap(c), a = [rnd() * 5 - 2.5, rnd() < 0.4 ? 0 : rnd() * 5 - 2.5];
    if (map.roots.some((z, i) => map.roots.some((w, j) => j < i && Math.hypot(z[0] - w[0], z[1] - w[1]) < 0.01))) continue;
    const { radius, root } = map.probe(...a), g = geometricForm(c, a);
    if (!g || !Number.isFinite(radius) || Math.abs(radius - 1) < 0.1 || radius > 20 || radius < 0.05) continue;
    tried++;
    const sizes = bySize(g.ts, 90), mag = sizes.map(z => Math.hypot(...z));
    const early = Math.max(...mag.slice(28, 38)), late = Math.max(...mag.slice(78, 88));
    if ((late < early) !== (radius > 1)) wrongGrowth++;
    if (radius > 1) {
      const x = cmul(g.r, sizes.reduce((s, z) => [s[0] + z[0], s[1] + z[1]], [0, 0]));
      if (Math.hypot(a[0] + x[0] - map.roots[root][0], a[1] + x[1] - map.roots[root][1]) > 0.02) wrongRoot++;
    }
  }
  check('the map names the right root', wrongRoot === 0, `${wrongRoot} of ${tried}`);
  check('the map knows where the sum blows up', wrongGrowth <= 1, `${wrongGrowth} of ${tried}`);
}
// digits against an integer square root, and the growth the page describes
{
  const isqrt = n => { let x = n, y = (x + 1n) / 2n; while (y < x) { x = y; y = (x + n / x) / 2n; } return x; };
  const two = solveDigits(eq('x^2 = 2').exact, ['1.4', '0'], { vertices: 10, maxDigits: 1000 });
  check('√2 to the last digit shown', isqrt(2n * 10n ** 4000n).toString().startsWith(two.re.replace('.', '')) && two.re.length > 900, two.re.length);
  const golden = solveDigits(eq('x^2 = x + 1').exact, ['1.5', '0'], { vertices: 7 });
  check('golden ratio', ((10n ** 2000n + isqrt(5n * 10n ** 4000n)) / 2n).toString().startsWith(golden.re.replace('.', '')));
  const newton = solveDigits(eq('x^3 = 2x + 5').exact, ['2', '0'], { vertices: 2 }).passes;
  check('two sides doubles', newton.slice(3).every((d, i) => d >= 1000 || Math.abs(d / newton[i + 2] - 2) < 0.25), newton.join());
  const ten = solveDigits(eq('x^5 - x - 1').exact, ['1.2', '0'], { vertices: 10 }).passes;
  check('ten sides grows about tenfold', ten[0] >= 9 && ten[1] >= 90 && ten[2] >= 900, ten.join());
  const sin10 = solveDigits(eq('8x^3 - 6x + 1').exact, ['0.2', '0']);
  check('sin 10°', Math.abs(Number(sin10.re) - Math.sin(Math.PI / 18)) < 1e-16);
  const cube = solveDigits(eq('x^2 + x + 1').exact, ['-0.5', '0.9']);
  check('complex root', cube.re.startsWith('−0.4999') || cube.re.startsWith('−0.5000'), cube.re.slice(0, 12));
  check('complex root, imaginary part', isqrt(3n * 10n ** 60n).toString().slice(0, 5) === '17320' && cube.im.startsWith('0.86602540378443864676'));
}
// every root gets a round start the series can use, and it isn't the root itself
{
  let bad = [];
  for (const text of ['x^5-x-1', '(x-1)(x-2)(x-3)', 'x^12 - 1', '1000x^3 - 1', 'x^2 - 1000000', 'x^7 - x^3 + 2', 'x - 3', 'x^4 + 1']) {
    const map = makeMap(eq(text).numbers);
    map.roots.forEach((z, i) => {
      const a = pickStart(map, i), hit = map.probe(...a);
      if (hit.root !== i || !(hit.radius > 1) || (eq(text).degree > 1 && !Number.isFinite(hit.radius))) bad.push(`${text} root ${z} start ${a}`);
    });
  }
  check('starts', bad.length === 0, bad.slice(0, 3).join(' ; '));
}

/* ---------- reading what people type ---------- */
for (const [typed, shown] of [
  ['x^5 - x - 1 = 0', 'x⁵ − x − 1'], ['8x³ − 6x + 1', '8x³ − 6x + 1'], ['(x-1)(x-2)', 'x² − 3x + 2'], ['x^3 = 2x + 5', 'x³ − 2x − 5'],
  ['0.2x^2 - x + 1', '0.2x² − x + 1'], ['x*x = 2', 'x² − 2'], ['2(x+1)^2', '2x² + 4x + 2'], ['y**4+1', 'x⁴ + 1'], ['x + -3', 'x − 3'], ['-x^2+3', '−x² + 3'], ['x^2/4 - 1', '0.25x² − 1'],
]) check(`reads ${typed}`, polyToText(parseEquation(typed)) === shown, polyToText(parseEquation(typed)));
for (const [typed, says] of [
  ['', 'Type an equation'], ['x^2 + y', 'one unknown'], ['sin(x)=1', 'Only numbers'], ['1/x = 2', 'other than a polynomial'], ['x^-1', 'whole numbers'], ['x^0.5', 'whole numbers'],
  ['x^13', 'stops at degree'], ['(x-1', 'not closed'], ['x-1)', 'nothing to close'], ['x = x', 'every number'], ['3 = 4', 'no unknown'], ['x^2 +', 'stops in the middle'], ['x==2', 'one equals sign'], ['x/0', 'divides by zero'],
]) check(`explains "${typed}"`, throwsWith(() => parseEquation(typed), says));
{
  const r = eq('(x-1)^2(x+3)');
  check('repeated roots are divided out', r.repeated && r.degree === 2 && polyToText(r.exact) === 'x² + 2x − 3');
  // every whole or fractional root must be named as itself, however many there are
  let wrong = 0, named = 0;
  for (let n = 2; n <= 12; n++) for (const from of [-6, -3, 1]) {
    const want = Array.from({ length: n }, (_, i) => from + i), e = eq(want.map(v => `(x - (${v}))`).join('*'));
    const got = allRoots(e.numbers).map(z => exactRoot(e.exact, z[0])).map(v => Number(String(v).replace('−', '-'))).sort((a, b) => a - b);
    named += n; if (got.join() !== want.join()) wrong++;
  }
  check('whole-number roots are named correctly', wrong === 0 && named === 231);
  const crowd = eq('(x-1)(x-2)(x-3)(x-4)(x-5)(x-6)(x-7)(x-8)(x+1)(x+2)(x+3)(x+4)');
  check('starting on a root adds exactly 0', shiftExactly(crowd.exact, ['8', '0'])[0].join() === '0,0' && shiftExactly(eq('5x^2-6x').exact, ['1.2', '0'])[0].join() === '0,0');
  const slow = shiftAt([-1, -1, 0, 0, 0, 1], [0.7, -1.3]), sure = shiftExactly(eq('x^5-x-1').exact, ['0.7', '-1.3']);
  check('the exact shift agrees with doubles', slow.every((z, i) => Math.hypot(z[0] - sure[i][0], z[1] - sure[i][1]) < 1e-12 * (1 + Math.hypot(...z))));
  check('exact roots', exactRoot(eq('(2x-1)(3x+2)').exact, 0.5) === '1/2' && exactRoot(eq('(2x-1)(3x+2)').exact, -2 / 3) === '−2/3' && exactRoot(eq('x^2=2').exact, Math.SQRT2) === null);
  check('tiny and huge coefficients survive', allRoots(eq('x^2 - 1000000000000').numbers).every(z => Math.abs(Math.abs(z[0]) - 1e6) < 1e-3));
}
check('starts are read', [['1.2', '1.2,0'], ['0.5 + 2i', '0.5,2'], ['-1-i', '-1,-1'], ['3i', '0,3'], ['i', '0,1'], ['-i', '0,-1'], ['−0.75+0.35i', '-0.75,0.35']].every(([t, want]) => readStart(t)?.join() === want)
  && ['', 'abc', '1.2.3', 'x'].every(t => readStart(t) === null));
check('fractions from decimals', decimalFraction('-1.25').n === -125n && decimalFraction('3e2').n === 300n && decimalFraction('5e-1').d === 10n);
check('complex numbers as text', complexText([0.5, -2]) === '0.5 − 2i' && complexText([0, 1]) === '1i' && complexText([3, 0]) === '3');
check('digits split', cutAt('2.0945', 3, 1) === 4 && cutAt('0.1736', 2, 0) === 4 && cutAt('0.0021', 1, -2) === 5 && cutAt('123.4', 2, 3) === 2);
{
  const now = readLink('#eq=x^5-x-1=0&from=0.2,1.1&sides=6');
  check('links', now.text === 'x^5-x-1=0' && now.start.join() === '0.2,1.1' && now.sides === 6);
  const old = readLink('#q=-1_-1_0_0_0_1&a=1.25&n=10');
  check('links from the first version', old && polyToText(parseEquation(old.text)) === 'x⁵ − x − 1' && old.start[0] === '1.25', old?.text);
  check('section links are left alone', readLink('#words') === null && readLink('') === null);
}

/* ---------- drawing ---------- */
{
  const p = vertexPositions(5);
  check('the roof is flat across the top, left end first', Math.abs(p[0][1] - p[4][1]) < 1e-9 && p[0][0] < p[4][0] && p.slice(1, 4).every(v => v[1] > p[0][1]));
  const map = makeMap(eq('x^5 - x - 1').numbers), minerals = mineralsFor(map.roots);
  const it = sampleStone(map, stoneExtent(map.roots), 41);
  let s;
  while (!(s = it.next()).done);
  const px = paintStone(s.value, minerals, 10, new Uint8ClampedArray(64 * 64 * 4), 64);
  check('the stone is a disc', px[3] === 0 && px[(32 * 64 + 32) * 4 + 3] === 255);
  check('mirror roots share a mineral', new Set(minerals).size === 3);
  check('twelve real roots get twelve minerals', new Set(mineralsFor(Array.from({ length: 12 }, (_, i) => [i, 0]))).size === 12);
}

/* ---------- the files themselves ---------- */
{
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  const ids = new Set([...html.matchAll(/\bid="([^"]+)"/g)].map(m => m[1]));
  const dir = new URL('../js/', import.meta.url), made = new Set(['tip', 'digits', 'digits-all', 'digits-copy']);
  const used = new Set();
  for (const f of readdirSync(dir)) {
    const js = readFileSync(new URL(f, dir), 'utf8');
    for (const m of js.matchAll(/(?:\$|getElementById|panEl|fidEl|pwEl|wvEl)\('([a-z-]+)'\)/g)) used.add(m[1]);
  }
  const missing = [...used].filter(id => !ids.has(id) && !made.has(id));
  check('every element the scripts reach for exists', missing.length === 0, missing.join());
  const links = [...html.matchAll(/href="#([^"]+)"/g)].map(m => m[1]).filter(id => !ids.has(id));
  check('every link within the page lands somewhere', links.length === 0, links.join());
  check('no duplicate ids', [...html.matchAll(/\bid="([^"]+)"/g)].length === ids.size);
}

console.log(failures ? `${failures} of ${ran} checks failed` : `all ${ran} checks passed`);
process.exit(failures ? 1 : 0);
