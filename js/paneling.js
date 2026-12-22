// The gluing move, written ∇̄_k in the papers. It takes k pictures and hangs
// them by their roofs from the k free sides of a (k+1)-gon, left to right. The
// monomial of the result is t_k times the monomials of the pieces, which is why
// the pictures with a (k+1)-gon at the roof add up to t_k S^k. The animation
// follows Mukewar (2025): show the pieces, then slide every corner to its place
// in the finished polygon.

import { enumerateDissections, typeOf, hyperCatalan } from './subdigons.js';
import { renderSubdigon, vertexPositions, termHTML } from './viz.js';
import { choices } from './dom.js';

// the pictures small enough to fit in a slot: the bare roof, the triangle, and
// the three on a square
const SLOT_OPTIONS = [
  { n: 2, faces: [] },
  ...enumerateDissections(3).map(f => ({ n: 3, faces: f })),
  ...enumerateDissections(4).map(f => ({ n: 4, faces: f })),
];

const pan = { k: 3, slots: [1, 0, 2, 1], raf: null };

// Slot i takes up corners offs[i]..offs[i+1] of the result, its roof lying along
// one free side of the polygon at the top.
function merged() {
  const pieces = pan.slots.slice(0, pan.k).map(i => SLOT_OPTIONS[i]);
  const offs = [0];
  for (const p of pieces) offs.push(offs[offs.length - 1] + p.n - 1);
  const n = offs[pan.k] + 1;
  const atRoof = offs.slice();
  const faces = [atRoof];
  pieces.forEach((p, i) => {
    for (const f of p.faces) faces.push(f.map(v => offs[i] + v));
  });
  return { pieces, offs, n, atRoof, faces };
}

function slotPsi(opt) {
  return termHTML(typeOf(opt.faces));
}

const panEl = id => document.getElementById(id);

function drawSlots() {
  panEl('pan-slots').querySelectorAll('.slot').forEach((b, i) => {
    b.hidden = i >= pan.k;
    const o = SLOT_OPTIONS[pan.slots[i]];
    b.innerHTML = renderSubdigon(o.faces, o.n, { size: 64, decorative: true });
  });
}

function drawSentence() {
  const m = merged();
  const type = typeOf(m.faces), C = hyperCatalan(type);
  const parts = [`<i>t</i><sub>${pan.k}</sub>`, ...m.pieces.map(slotPsi)];
  panEl('pan-says').innerHTML =
    `<span class="math">${parts.join(' · ')} = ${termHTML(type)}</span>
     <span class="aside">one of the ${C} picture${C === 1n ? '' : 's'} behind <span class="math">${C === 1n ? '' : C}${termHTML(type)}</span></span>`;
}

function buildStage() {
  const m = merged();
  const W = 460, H = 320;
  const end = vertexPositions(m.n, 132, W / 2, 162);
  const at = i => W / 2 + (i - (pan.k - 1) / 2) * Math.min(112, (W - 40) / pan.k);
  const topStart = vertexPositions(pan.k + 1, 54, W / 2, 74);
  const pieceStarts = m.pieces.map((p, i) => vertexPositions(p.n, 34, at(i), 236));

  const polys = [{ cls: `face face-${pan.k + 1}`, start: topStart, end: m.atRoof.map(v => end[v]) }];
  m.pieces.forEach((p, i) => {
    const off = m.offs[i];
    for (const f of p.faces) {
      polys.push({ cls: `face face-${f.length}`, start: f.map(v => pieceStarts[i][v]), end: f.map(v => end[off + v]) });
    }
    // each piece keeps its roof in view until it lands on a side
    polys.push({ cls: p.faces.length ? 'roof landing' : 'bare', start: [pieceStarts[i][0], pieceStarts[i][p.n - 1]], end: [end[off], end[off + p.n - 1]] });
  });
  polys.push({ cls: 'roof', start: [topStart[0], topStart[pan.k]], end: [end[0], end[m.n - 1]] });

  panEl('pan-stage').innerHTML = `<svg viewBox="0 0 ${W} ${H}" class="subdigon stage" role="img"
      aria-label="${pan.k} pictures being glued to the free sides of a ${pan.k + 1}-gon">
    ${polys.map((p, i) => `<polygon id="pan-poly-${i}" class="${p.cls}" points=""/>`).join('')}
  </svg>`;
  return polys;
}

let stagePolys = [];
function setFrame(t) {
  const e = t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
  stagePolys.forEach((p, i) => {
    const node = panEl(`pan-poly-${i}`);
    if (!node) return;
    node.setAttribute('points', p.start.map((s, j) => {
      const q = p.end[j];
      return `${(s[0] + (q[0] - s[0]) * e).toFixed(2)},${(s[1] + (q[1] - s[1]) * e).toFixed(2)}`;
    }).join(' '));
    if (p.cls === 'roof landing') node.style.opacity = String(1 - Math.max(0, (e - 0.75) / 0.25));
  });
}

function glue() {
  cancelAnimationFrame(pan.raf);
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return setFrame(1);
  setFrame(0);
  const t0 = performance.now(), hold = 450, dur = 1100;
  const tick = now => {
    const t = Math.min(1, Math.max(0, (now - t0 - hold) / dur));
    setFrame(t);
    if (t < 1) pan.raf = requestAnimationFrame(tick);
  };
  pan.raf = requestAnimationFrame(tick);
}

let panSeen = false;
function drawPaneling() {
  drawSlots();
  drawSentence();
  stagePolys = buildStage();
  if (panSeen) glue(); else setFrame(0);
}

if (typeof document !== 'undefined' && document.getElementById('pan-stage')) {
  choices(panEl('pan-shape'), [2, 3, 4].map(k => ({
    value: k, label: ['Triangle', 'Quadrilateral', 'Pentagon'][k - 2], tip: `Has ${k} free sides to hang a picture from.`,
  })), pan.k, k => { pan.k = k; drawPaneling(); });
  panEl('pan-slots').innerHTML = pan.slots.map((_, i) =>
    `<button type="button" class="slot" aria-label="swap picture ${i + 1}" data-tip="Click for the next small picture."></button>`).join('');
  panEl('pan-slots').addEventListener('click', e => {
    const b = e.target.closest('.slot');
    if (!b) return;
    const i = [...panEl('pan-slots').children].indexOf(b);
    pan.slots[i] = (pan.slots[i] + 1) % SLOT_OPTIONS.length;
    drawPaneling();
  });
  panEl('pan-again').addEventListener('click', glue);
  drawPaneling();
  // glue for the first time when the reader actually gets here
  const io = new IntersectionObserver(entries => {
    if (!panSeen && entries.some(e => e.isIntersecting)) { panSeen = true; glue(); io.disconnect(); }
  }, { threshold: 0.5 });
  io.observe(panEl('pan-stage'));
}
