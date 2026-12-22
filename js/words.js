// A picture as a word. Put a node in every piece, join pieces that share a
// diagonal, and hang the tree from the piece at the roof. Reading it top down
// and left to right gives a word: each piece writes its number of free sides
// and each outer edge writes 0. The rank of a word is the sum of (letter − 1),
// and one picture always has rank −1. Raney's lemma (Theorem 4 of Rubine and
// Mukewar) says a string of rank −n has exactly n rotations that read as n
// words, and the parsing rule below is their proof.

import { enumerateDissections } from './subdigons.js';
import { vertexPositions, renderSubdigon } from './viz.js';
import { choices } from './dom.js';

export function dualTree(faces, n) {
  if (!faces.length) return { face: null, k: 0, children: [], edge: [0, n - 1] };
  const byRoof = new Map();
  for (const f of faces) byRoof.set(`${f[0]}-${f[f.length - 1]}`, f);
  const build = face => ({
    face,
    k: face.length - 1,
    children: face.slice(0, -1).map((v, i) => {
      const w = face[i + 1];
      if (w - v === 1) return { face: null, k: 0, children: [], edge: [v, w] };
      return build(byRoof.get(`${v}-${w}`));
    }),
  });
  return build(byRoof.get(`0-${n - 1}`));
}

export function wordOf(tree) {
  const out = [];
  const walk = t => { out.push(t.k); t.children.forEach(walk); };
  walk(tree);
  return out;
}

export function rank(letters) {
  return letters.reduce((a, k) => a + k - 1, 0);
}

// Reading from the right, a letter k followed by k finished words becomes one
// finished word. trace[i] is the number of finished words in hand after
// letter i, or null once parsing has failed.
export function parseWords(letters) {
  let c = 0, ok = true;
  const trace = Array(letters.length).fill(null);
  for (let i = letters.length - 1; i >= 0; i--) {
    if (c < letters[i]) { ok = false; break; }
    c = c - letters[i] + 1;
    trace[i] = c;
  }
  return { ok, count: ok ? c : 0, trace };
}

export function rotate(list, offset) {
  return list.map((_, i) => list[(i + offset) % list.length]);
}

export function validRotations(letters, n) {
  const out = [];
  for (let s = 0; s < letters.length; s++) {
    const p = parseWords(rotate(letters, s));
    if (p.ok && p.count === n) out.push(s);
  }
  return out;
}

// The subdigon with its dual tree drawn on top; nodes carry data-idx in
// preorder so a letter of the word can point back at its node.
export function renderTreeOverlay(faces, n, { size = 120 } = {}) {
  const base = renderSubdigon(faces, n, { size, showVertices: false, decorative: true });
  const pts = vertexPositions(n);
  const nodes = [];
  const centroid = f => f.reduce((a, v) => [a[0] + pts[v][0] / f.length, a[1] + pts[v][1] / f.length], [0, 0]);
  const walk = (t, parent) => {
    const idx = nodes.length;
    const pos = t.face
      ? centroid(t.face)
      : [(pts[t.edge[0]][0] + pts[t.edge[1]][0]) / 2, (pts[t.edge[0]][1] + pts[t.edge[1]][1]) / 2];
    nodes.push({ idx, k: t.k, pos, parent });
    t.children.forEach(c => walk(c, idx));
  };
  walk(dualTree(faces, n), null);
  let overlay = '';
  for (const nd of nodes) {
    if (nd.parent === null) continue;
    const p = nodes[nd.parent].pos;
    overlay += `<line class="tree-edge" x1="${p[0].toFixed(1)}" y1="${p[1].toFixed(1)}" x2="${nd.pos[0].toFixed(1)}" y2="${nd.pos[1].toFixed(1)}"/>`;
  }
  for (const nd of nodes) {
    overlay += `<g class="tree-node${nd.k ? '' : ' leaf'}" data-idx="${nd.idx}">
      <circle cx="${nd.pos[0].toFixed(1)}" cy="${nd.pos[1].toFixed(1)}" r="${nd.k ? 7 : 5.2}"/>
      <text x="${nd.pos[0].toFixed(1)}" y="${nd.pos[1].toFixed(1)}" dy="2.7" text-anchor="middle">${nd.k}</text></g>`;
  }
  return base.replace('</svg>', overlay + '</svg>');
}

const WORD_OPTIONS = [];
for (let n = 2; n <= 5; n++) for (const f of enumerateDissections(n)) WORD_OPTIONS.push({ n, faces: f });

const wv = { r: 2, slots: [1, 6, 3], offset: 0 };
const wvEl = id => document.getElementById(id);

function slotWord(i) {
  const o = WORD_OPTIONS[wv.slots[i]];
  return wordOf(dualTree(o.faces, o.n));
}

function drawWords() {
  wvEl('wv-slots').querySelectorAll('.word-slot').forEach((b, i) => {
    b.hidden = i >= wv.r;
    if (b.hidden) return;
    const o = WORD_OPTIONS[wv.slots[i]];
    b.innerHTML = `${renderTreeOverlay(o.faces, o.n, { size: 132 })}<span class="slot-word">${slotWord(i).join(' ')}</span>`;
  });
  drawRotation();
}

function drawRotation() {
  // the words run together, each letter remembering its picture and node
  const tagged = [];
  for (let i = 0; i < wv.r; i++) slotWord(i).forEach((k, idx) => tagged.push({ k, slot: i, idx }));
  const turned = rotate(tagged, wv.offset % tagged.length);
  const letters = turned.map(t => t.k);
  const parsed = parseWords(letters);
  const good = validRotations(letters, wv.r);
  const stuckAt = parsed.ok ? -1 : parsed.trace.lastIndexOf(null);

  wvEl('wv-word').innerHTML = turned.map((t, i) => {
    const v = parsed.trace[i];
    return `<span class="letter slot-${t.slot}${i === stuckAt ? ' stuck' : ''}" data-slot="${t.slot}" data-idx="${t.idx}">
      <span class="glyph">${t.k}</span><span class="tally">${v === null ? '' : v}</span></span>`;
  }).join('');

  const reads = parsed.ok && parsed.count === wv.r;
  wvEl('wv-says').innerHTML = `${reads ? `<b>Reads as ${wv.r} word${wv.r > 1 ? 's' : ''}.</b>` : `<b>Doesn't read</b> as ${wv.r} word${wv.r > 1 ? 's' : ''}.`}
    ${good.length} of the ${letters.length} rotations do.`;
}

if (typeof document !== 'undefined' && document.getElementById('wv-slots')) {
  choices(wvEl('wv-count'), [1, 2, 3].map(r => ({ value: r, label: `${r} picture${r > 1 ? 's' : ''}`, tip: `Expect exactly ${r} rotation${r > 1 ? 's' : ''} that read${r > 1 ? '' : 's'}.` })),
    wv.r, r => { wv.r = r; wv.offset = 0; drawWords(); });
  wvEl('wv-slots').innerHTML = wv.slots.map((_, i) =>
    `<button type="button" class="word-slot slot-${i}" aria-label="swap picture ${i + 1}" data-tip="Click for another picture."></button>`).join('');
  wvEl('wv-slots').addEventListener('click', e => {
    const b = e.target.closest('.word-slot');
    if (!b) return;
    const i = [...wvEl('wv-slots').children].indexOf(b);
    wv.slots[i] = (wv.slots[i] + 1) % WORD_OPTIONS.length;
    wv.offset = 0;
    drawWords();
  });
  wvEl('wv-rotate').addEventListener('click', () => { wv.offset += 1; drawRotation(); });
  wvEl('wv-shuffle').addEventListener('click', () => {
    wv.slots = wv.slots.map(() => Math.floor(Math.random() * WORD_OPTIONS.length));
    wv.offset = 0;
    drawWords();
  });
  const light = (e, on) => {
    const l = e.target.closest?.('.letter');
    if (l) wvEl('wv-slots').querySelector(`.slot-${l.dataset.slot} .tree-node[data-idx="${l.dataset.idx}"]`)?.classList.toggle('lit', on);
  };
  wvEl('wv-word').addEventListener('mouseover', e => light(e, true));
  wvEl('wv-word').addEventListener('mouseout', e => light(e, false));
  drawWords();
}
