// The top of the page: type an equation, see its stone, and watch the digits
// come out of the polygon counts.

import { parseEquation, prepare, exactRoot, polyToText } from './poly.js';
import { makeMap, pickStart, solveDigits, geometricForm, shiftExactly, bySize, picturesBySize } from './solver.js';
import { mineralsFor, mineralColor, stoneExtent, sampleStone, paintStone } from './stone.js';
import { cuttings } from './pictures.js';
import { renderSubdigon } from './viz.js';
import { MINUS, complexText, readStart, readLink, cutAt } from './text.js';
import { $, flash } from './dom.js';

const EXAMPLES = [
  { text: 'x^5 - x - 1 = 0', start: ['1.2', '0'], label: 'x⁵ − x − 1 = 0', tip: 'No formula with roots and powers exists for this one.' },
  { text: 'x^3 = 2x + 5', start: ['2', '0'], label: 'x³ = 2x + 5', tip: 'Newton’s own example for his method, first printed by Wallis in 1685.' },
  { text: '8x^3 - 6x + 1 = 0', start: ['0.2', '0'], label: '8x³ − 6x + 1 = 0', tip: 'One of its roots is the sine of 10°.' },
  { text: 'x^2 = x + 1', start: ['1.5', '0'], label: 'x² = x + 1', tip: 'The golden ratio. Only triangles are needed.' },
];
const SITE = 'https://prathammukewar.github.io/geode/';

const st = { text: '', typed: null, eq: null, map: null, minerals: [], start: ['0', '0'], sides: 10, root: -1, answer: null, live: false, samples: null };

const startNumbers = () => st.start.map(v => Number(v));
const startText = () => {
  const [re, im] = st.start;
  if (Number(im) === 0) return re.replace('-', MINUS);
  const i = `${im.replace('-', '')}i`;
  return Number(re) === 0 ? (im.startsWith('-') ? MINUS : '') + i : `${re.replace('-', MINUS)} ${im.startsWith('-') ? MINUS : '+'} ${i}`;
};
/* ---------- an equation goes in ---------- */
function setEquation(text, { start = null, scroll = false } = {}) {
  const note = $('eq-note');
  let typed;
  try {
    typed = parseEquation(text);
  } catch (err) {
    note.textContent = err.message;
    note.classList.add('bad');
    $('eq-input').setAttribute('aria-invalid', 'true');
    return false;
  }
  note.classList.remove('bad');
  $('eq-input').removeAttribute('aria-invalid');
  st.text = text.trim();
  st.typed = typed;
  st.eq = prepare(typed);
  note.textContent = st.eq.repeated ? 'This one has a repeated root. The series can’t work at one, so the extra copies are divided out first.' : '';
  st.map = makeMap(st.eq.numbers);
  st.minerals = mineralsFor(st.map.roots);
  const order = st.map.roots.map((_, i) => i).sort((a, b) => {
    const [x, y] = [st.map.roots[a], st.map.roots[b]];
    return (x[1] !== 0) - (y[1] !== 0) || (x[1] === 0 ? y[0] - x[0] : x[0] - y[0] || y[1] - x[1]);
  });
  st.order = order;
  const fallback = pickStart(st.map, order[0]).map(String);
  st.start = start && start.every(v => Number.isFinite(Number(v))) ? start : fallback;
  drawRoots();
  drawStone();
  solve({ animate: true });
  if (scroll) $('solve').scrollIntoView({ block: 'start', behavior: 'smooth' });
  return true;
}

function drawRoots() {
  $('root-list').innerHTML = st.order.map(i => {
    const z = st.map.roots[i];
    const exact = z[1] === 0 ? exactRoot(st.eq.exact, z[0]) : null;
    return `<button type="button" class="root" data-root="${i}"><span class="dot" style="background:${mineralColor(st.minerals[i])}"></span>${exact || complexText(z, 6)}</button>`;
  }).join('');
}

/* ---------- the stone ---------- */
const canvas = $('stone-canvas');
let sampling = 0;
function drawStone() {
  const run = ++sampling;
  st.extent = stoneExtent(st.map.roots);
  // a rough slice straight away, then the full one over the next few frames
  let quick = sampleStone(st.map, st.extent, 57), step;
  while (!(step = quick.next()).done);
  st.samples = step.value;
  paint();
  const fine = sampleStone(st.map, st.extent, 201);
  const work = () => {
    if (run !== sampling) return;
    const until = performance.now() + 9;
    let s;
    do s = fine.next(); while (!s.done && performance.now() < until);
    if (s.done) { st.samples = s.value; paint(); } else requestAnimationFrame(work);
  };
  requestAnimationFrame(work);
}
function paint() {
  if (!st.samples) return;
  const css = canvas.clientWidth || 440;
  const w = Math.min(1100, Math.round(css * Math.min(2, window.devicePixelRatio || 1)));
  if (canvas.width !== w) { canvas.width = w; canvas.height = w; }
  const ctx = canvas.getContext('2d');
  const image = ctx.createImageData(w, w);
  paintStone(st.samples, st.minerals, st.sides, image.data, w);
  ctx.putImageData(image, 0, 0);
}
// page position <-> number, with the slice as the unit disc
const toStone = z => [50 + (z[0] / st.extent) * 50, 50 - (z[1] / st.extent) * 50];
function drawMarks() {
  const a = toStone(startNumbers());
  const inside = Math.hypot(a[0] - 50, a[1] - 50) < 50;
  $('stone-marks').innerHTML = `
    <line class="reals" x1="0.6" y1="50" x2="99.4" y2="50"/>
    ${st.map.roots.map((z, i) => { const p = toStone(z); return `<circle class="root-mark${i === st.root ? ' on' : ''}" cx="${p[0].toFixed(2)}" cy="${p[1].toFixed(2)}" r="${i === st.root ? 1.5 : 0.9}"/>`; }).join('')}
    ${inside ? `<g class="start-mark" transform="translate(${a[0].toFixed(2)} ${a[1].toFixed(2)})"><circle r="2.6"/><path d="M-4.2 0h2.4M1.8 0h2.4M0-4.2v2.4M0 1.8v2.4"/></g>` : ''}`;
}
function pointAt(e) {
  const box = canvas.getBoundingClientRect();
  const x = ((e.clientX - box.left) / box.width) * 2 - 1, y = 1 - ((e.clientY - box.top) / box.height) * 2;
  if (x * x + y * y > 1) return null;
  // two decimals is as fine as a pointer can aim; near the real line, land on it
  const places = Math.max(0, 2 - Math.floor(Math.log10(st.extent)));
  const round = v => +v.toFixed(places);
  return [round(x * st.extent), Math.abs(y) < 0.03 ? 0 : round(y * st.extent)];
}
const digitsPerPass = radius => Math.max(0, Math.floor(st.sides * Math.log10(radius)));
canvas.parentElement.addEventListener('pointermove', e => {
  const z = st.map && pointAt(e);
  if (!z) return;
  const hit = st.map.probe(z[0], z[1]);
  $('stone-says').innerHTML = hit.root < 0
    ? `${complexText(z)}: rock, where the sum blows up`
    : `${complexText(z)}: leads to ${complexText(st.map.roots[hit.root])}, about ${Math.min(99, digitsPerPass(hit.radius))} digits in one pass`;
});
canvas.parentElement.addEventListener('pointerleave', () => { $('stone-says').textContent = 'Click anywhere to start from there'; });
canvas.parentElement.addEventListener('click', e => {
  const z = st.map && pointAt(e);
  if (z) { st.start = z.map(String); solve({ animate: true }); }
});

/* ---------- the digits ---------- */
let reveal = 0;
function solve({ animate = false } = {}) {
  clearTimeout(reveal);
  const a = startNumbers();
  const hit = st.map.probe(a[0], a[1]);
  st.radius = hit.radius;
  st.root = hit.root;
  $('start-input').value = startText().replace(new RegExp(MINUS, 'g'), '-');
  $('start-input').removeAttribute('aria-invalid');
  document.querySelectorAll('#root-list .root').forEach(b => b.setAttribute('aria-pressed', String(+b.dataset.root === st.root)));
  $('sides-count').textContent = st.sides;
  $('sides-note').textContent = st.sides === 2 ? 'Only the bare roof is left, and a pass is one step of Newton’s method.'
    : st.sides === 3 ? 'Up to triangles, a pass is one step of Chebyshev’s method.'
      : `Each pass multiplies the right digits by about ${st.sides}.`;
  drawMarks();
  drawLedger();
  const out = $('answer');
  if (hit.root < 0) {
    st.answer = null;
    out.innerHTML = `<p class="answer-head">No answer from ${startText()}</p>
      <p>That’s a spot in the rock. Each bigger polygon pushes the total further away, as the table below shows. Pick a start in one of the colours.</p>`;
    $('answer-said').textContent = `No answer from ${startText()}. The sum blows up there.`;
    syncAddress();
    return;
  }
  const z = st.map.roots[st.root];
  st.exact = z[1] === 0 ? exactRoot(st.eq.exact, z[0]) : null;
  st.answer = solveDigits(st.eq.exact, st.start, { vertices: st.sides, maxDigits: 1000, near: z });
  const made = st.answer ? st.answer.passes[st.answer.passes.length - 1] : 0;
  if (made < 3 && !st.exact) {
    st.answer = null;
    out.innerHTML = `<p class="answer-head">Too close to the edge</p>
      <p>The full sum works from ${startText()}, but only just, and passes that stop at ${st.sides} sides wander off. Start a little further in.</p>`;
    $('answer-said').textContent = `No answer from ${startText()}. It is too close to the edge.`;
  } else {
    showAnswer(animate && !window.matchMedia('(prefers-reduced-motion: reduce)').matches);
    // said aloud once, without reading out every digit
    $('answer-said').textContent = st.exact ? `The root is exactly ${st.exact}` : `${plural(made, 'digit')} found. The root starts ${complexText(z, 6)}`;
  }
  syncAddress();
}

const plural = (n, w) => `${n.toLocaleString('en-US')} ${w}${n === 1 ? '' : 's'}`;
function digitRuns(text, passes, lead) {
  let from = 0;
  return passes.map((d, i) => {
    const to = Math.max(from, cutAt(text, d, lead));
    const run = `<span class="run run-${Math.min(i, 3)}">${text.slice(from, to)}</span>`;
    from = to;
    return run;
  }).join('');
}
// "One pass makes 10 digits right, 2 make 96 and 3 make 956."
function passSentence(passes, capped) {
  const count = passes.map((d, i) => (capped && i === passes.length - 1 ? 'more than ' : '') + d.toLocaleString('en-US'));
  const first = `One pass makes ${count[0]} digit${passes[0] === 1 ? '' : 's'} right`;
  if (passes.length > 4) return `${first}, and the next ones make ${count.slice(1, -1).join(', ')} and ${count[count.length - 1]}.`;
  const rest = count.slice(1).map((d, i) => `${i + 2} make ${d}`);
  if (!rest.length) return first + '.';
  return `${[first, ...rest.slice(0, -1)].join(', ')} and ${rest[rest.length - 1]}.`;
}
function showAnswer(animate) {
  const { passes, lead, re, im, capped } = st.answer;
  const out = $('answer');
  const z = st.map.roots[st.root];
  const isComplex = z[1] !== 0;
  const paintUpTo = n => {
    const done = passes.slice(0, n);
    const run = part => (part === '0' ? '0' : digitRuns(part, done, lead));
    const last = done[done.length - 1];
    const long = last > 260 && !st.exact;
    out.innerHTML = `
      <p class="answer-head"><span class="dot" style="background:${mineralColor(st.minerals[st.root])}"></span>${st.exact ? `<span class="math"><i>x</i></span> = ${st.exact}, exactly` : plural(last, 'digit') + ' of the root'}</p>
      <div class="digits${long && !st.showAll ? ' folded' : ''}" id="digits" style="--mineral:${mineralColor(st.minerals[st.root])}"${st.exact ? ' hidden' : ''}>
        ${isComplex ? `<p>${run(re)}</p><p><span class="sign">${im.startsWith(MINUS) ? '' : '+ '}</span>${run(im)}<i class="math">i</i></p>` : `<p>${run(re)}</p>`}
      </div>
      <div class="answer-foot"><p>Start at ${startText()}. ${passSentence(done, capped && n === passes.length)}</p>
        <div class="buttons">${long ? `<button type="button" class="quiet" id="digits-all">${st.showAll ? 'Show fewer' : 'Show all'}</button>` : ''}<button type="button" class="quiet" id="digits-copy"${st.exact ? ' hidden' : ''}>Copy digits</button></div></div>`;
    $('digits-all')?.addEventListener('click', () => { st.showAll = !st.showAll; paintUpTo(passes.length); });
    $('digits-copy').addEventListener('click', e => copyDigits(e.currentTarget));
  };
  if (!animate) return paintUpTo(passes.length);
  let n = 1;
  const next = () => { paintUpTo(n); if (n < passes.length) { n++; reveal = setTimeout(next, 420); } };
  next();
}
function copyDigits(button) {
  const { re, im } = st.answer;
  const text = (im === '0' ? re : `${re} ${im.startsWith(MINUS) ? '-' : '+'} ${im.replace(MINUS, '')}i`).replace(new RegExp(MINUS, 'g'), '-');
  navigator.clipboard.writeText(text).then(() => flash(button, 'Copied')).catch(() => flash(button, 'Select them to copy'));
}

/* ---------- how one pass adds up ---------- */
const SHAPES = { 2: 'the roof alone', 3: 'triangle', 4: 'square', 5: 'pentagon', 6: 'hexagon' };
function drawLedger() {
  const a = startNumbers(), form = geometricForm(st.eq.numbers, a, shiftExactly(st.eq.exact, st.start));
  const body = $('ledger-rows');
  if (!form) {
    body.innerHTML = '<tr role="row"><td role="cell" colspan="4">The curve is flat here, so there is no first step to take.</td></tr>';
    $('ledger-form').textContent = '';
    return;
  }
  const ks = Object.keys(form.ts).map(Number);
  const sizes = bySize(form.ts, st.sides), counts = picturesBySize(ks, st.sides);
  const target = st.root >= 0 ? st.map.roots[st.root] : null;
  let total = [a[0], a[1]];
  const allowed = new Set(ks.map(k => k + 1));
  const rows = sizes.map((s, i) => {
    const n = i + 2;
    const add = [form.r[0] * s[0] - form.r[1] * s[1], form.r[0] * s[1] + form.r[1] * s[0]];
    total = [total[0] + add[0], total[1] + add[1]];
    const list = n <= 5 ? cuttings(n).filter(d => d.every(f => allowed.has(f.length))) : [];
    const pics = list.length
      ? `<span class="tiny">${list.map(d => renderSubdigon(d, n, { size: n === 2 ? 40 : 30, showVertices: false, decorative: true })).join('')}</span>`
      : '';
    return `<tr role="row"><th scope="row" role="rowheader">${SHAPES[n] || `${n} sides`}</th>
      <td role="cell">${pics}<span class="count">${counts[i].toLocaleString('en-US')}</span></td>
      <td role="cell" class="num">${add[0] > 0 && add[1] === 0 ? '+' : ''}${complexText(add, 3)}</td>
      <td role="cell" class="num total">${agreeing(total, target)}</td></tr>`;
  });
  body.innerHTML = rows.join('');
  $('ledger-form').innerHTML = ks.length
    ? `Around ${startText()} the equation becomes <span class="math"><i>α</i> = 1 + ${ks.map(k => `<i>t</i><sub>${k}</sub><i>α</i><sup>${k}</sup>`).join(' + ')}</span>, with ${ks.map(k => `<span class="pair"><span class="math"><i>t</i><sub>${k}</sub></span> = ${complexText(form.ts[k], 3)}</span>`).join(', ')}.`
    : 'This equation is already a straight line, so the roof alone finishes it.';
  $('ledger-sum').textContent = `${counts.reduce((x, y) => x + y, 0).toLocaleString('en-US')} pictures counted in this pass`;
}
// The running total, with the digits that already match the root marked.
function agreeing(total, target) {
  if (!Number.isFinite(total[0]) || !Number.isFinite(total[1])) return 'too big to write';
  if (!target) return complexText(total, 6);
  const off = Math.hypot(total[0] - target[0], total[1] - target[1]);
  const size = Math.hypot(target[0], target[1]) || 1;
  const right = Math.min(15, Math.max(0, Math.floor(-Math.log10(Math.max(off / size, 1e-16)))));
  if (target[1] !== 0) return `${complexText(total, Math.max(4, Math.min(10, right + 2)))}`;
  const text = Math.abs(total[0]).toFixed(Math.max(0, 14 - Math.floor(Math.log10(size)) - 1));
  const lead = Math.floor(Math.log10(size)) + 1;
  const cut = right === 0 ? 0 : cutAt(text, right, lead);
  return `${total[0] < 0 ? MINUS : ''}<b>${text.slice(0, cut)}</b>${text.slice(cut)}`;
}

/* ---------- links and pictures to share ---------- */
function stateLink() {
  const eq = encodeURIComponent(st.text).replace(/%20/g, '').replace(/%5E/g, '^').replace(/%3D/g, '=').replace(/%2F/g, '/').replace(/%2B/g, '+');
  return `#eq=${eq}&from=${st.start[0]}${Number(st.start[1]) ? ',' + st.start[1] : ''}&sides=${st.sides}`;
}
// Only after the reader has done something: a plain visit keeps a clean address.
function syncAddress() {
  // Safari refuses after 100 of these in 30 seconds, which a slider can reach
  try { if (st.live) history.replaceState(null, '', stateLink()); } catch { /* the next one will do */ }
}
const setSides = v => { st.sides = Math.min(14, Math.max(2, v)); $('sides').value = st.sides; };

// A square card: the stone, the equation, and where it came from.
async function stoneCard() {
  const S = 1200, c = document.createElement('canvas');
  c.width = S; c.height = S;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#f1f2f0';
  ctx.fillRect(0, 0, S, S);
  const w = 900, layer = document.createElement('canvas');
  layer.width = w; layer.height = w;
  const lx = layer.getContext('2d'), image = lx.createImageData(w, w);
  paintStone(st.samples, st.minerals, st.sides, image.data, w);
  lx.putImageData(image, 0, 0);
  ctx.drawImage(layer, (S - w) / 2, 60);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#1b1f1c';
  let px = 56;
  const label = polyToText(st.typed) + ' = 0', family = '"Atkinson Hyperlegible Next", system-ui, sans-serif';
  do { ctx.font = `500 ${px}px ${family}`; px -= 2; } while (ctx.measureText(label).width > S - 140 && px > 18);
  ctx.fillText(label, S / 2, 1060);
  ctx.font = `400 28px ${family}`;
  ctx.fillStyle = '#5c635e';
  ctx.fillText('prathammukewar.github.io/geode', S / 2, 1122);
  return new Promise(done => c.toBlob(done, 'image/png'));
}

if (canvas) {
  $('eq-form').addEventListener('submit', e => {
    e.preventDefault();
    if (setEquation($('eq-input').value)) $('shared-note').hidden = true;
  });
  choicesOfExamples();
  $('root-list').addEventListener('click', e => {
    const b = e.target.closest('.root');
    if (!b) return;
    st.start = pickStart(st.map, +b.dataset.root).map(String);
    solve({ animate: true });
  });
  $('sides').addEventListener('input', e => { setSides(+e.target.value); paint(); solve(); });
  $('start-input').addEventListener('change', e => {
    const v = readStart(e.target.value);
    if (!v) { e.target.setAttribute('aria-invalid', 'true'); $('stone-says').textContent = 'A start is a number, like 1.2 or 0.5 + 2i'; return; }
    st.start = v;
    solve({ animate: true });
  });
  $('share-eq').addEventListener('click', async e => {
    const button = e.currentTarget;
    history.replaceState(null, '', stateLink());
    const url = (location.protocol === 'https:' ? location.origin + location.pathname : SITE) + stateLink();
    const best = st.answer ? st.answer.passes[st.answer.passes.length - 1] : 0;
    const text = best ? `${polyToText(st.typed)} = 0, solved to ${plural(best, 'digit')} by counting polygons` : `The stone of ${polyToText(st.typed)} = 0`;
    if (navigator.share && window.matchMedia('(pointer: coarse)').matches) {
      try { await navigator.share({ title: 'Geode', text, url }); } catch { /* the person closed the sheet */ }
      return;
    }
    navigator.clipboard.writeText(`${text}: ${url}`).then(() => flash(button, 'Link copied')).catch(() => flash(button, 'Copy the address bar'));
  });
  $('save-stone').addEventListener('click', async e => {
    const button = e.currentTarget, blob = await stoneCard();
    const name = `stone-${polyToText(st.typed, { plain: true }).replace(/[^\w^+-]+/g, '')}.png`;
    const file = new File([blob], name, { type: 'image/png' });
    if (window.matchMedia('(pointer: coarse)').matches && navigator.canShare?.({ files: [file] })) {
      try { await navigator.share({ files: [file] }); } catch { /* closed */ }
      return;
    }
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = name;
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 4000);
    flash(button, 'Saved');
  });
  let resizing;
  window.addEventListener('resize', () => { clearTimeout(resizing); resizing = setTimeout(paint, 150); });

  const link = readLink(location.hash);
  if (link) setSides(link.sides); else setSides(10);
  const first = link && link.text ? link : { text: EXAMPLES[0].text, start: EXAMPLES[0].start };
  $('eq-input').value = first.text;
  if (!setEquation(first.text, { start: first.start })) {
    $('eq-input').value = EXAMPLES[0].text;
    setEquation(EXAMPLES[0].text, { start: EXAMPLES[0].start });
  } else if (link) $('shared-note').hidden = false;
  st.live = true;
  // someone may paste another link into the same tab
  window.addEventListener('hashchange', () => {
    const next = readLink(location.hash);
    if (!next) return;
    setSides(next.sides);
    $('eq-input').value = next.text;
    setEquation(next.text, { start: next.start });
  });
}

function choicesOfExamples() {
  const box = $('examples');
  box.innerHTML = EXAMPLES.map((x, i) => `<button type="button" class="example" data-i="${i}" data-tip="${x.tip}">${x.label}</button>`).join('')
    + '<button type="button" class="example" data-i="any" data-tip="Makes up an equation of degree 3 to 8.">Surprise me</button>';
  box.addEventListener('click', e => {
    const b = e.target.closest('button');
    if (!b) return;
    const x = b.dataset.i === 'any' ? { text: randomEquation(), start: null } : EXAMPLES[+b.dataset.i];
    $('eq-input').value = x.text;
    $('shared-note').hidden = true;
    setEquation(x.text, { start: x.start });
  });
}
function randomEquation() {
  const pick = n => Math.floor(Math.random() * n);
  const degree = 3 + pick(6), c = Array(degree + 1).fill(0n);
  c[degree] = 1n;
  c[0] = BigInt((pick(5) + 1) * (pick(2) ? 1 : -1));
  for (let k = 0; k < 1 + pick(3); k++) c[1 + pick(degree - 1)] = BigInt((pick(5) + 1) * (pick(2) ? 1 : -1));
  return polyToText(c.map(n => ({ n, d: 1n })), { plain: true }) + ' = 0';
}
