// The first two figures: count the pictures of a given mix, then see the same
// counts as the coefficients of the series.

import {
  enumerateDissections, typeOf, typeKey, hyperCatalan, vertexCount, faceCount, typeVectors, centralFace,
} from './subdigons.js';
import { renderSubdigon, describeType, termHTML } from './viz.js';
import { $, termButton, typeFromKey } from './dom.js';

export const FACE_LABELS = { 2: 'triangle', 3: 'quadrilateral', 4: 'pentagon', 5: 'hexagon', 6: 'heptagon', 7: 'octagon' };

const cache = new Map();
export function cuttings(n) {
  if (!cache.has(n)) cache.set(n, enumerateDissections(n));
  return cache.get(n);
}
export function picturesOf(m) {
  const key = typeKey(m);
  if (key === '') return [[]];
  return cuttings(vertexCount(m)).filter(d => typeKey(typeOf(d)) === key);
}

// A grid of pictures that starts short, with a button for the rest.
export function gallery(box, list, n, { first = 28, size = 96, roofPiece = false } = {}) {
  const draw = all => {
    const shown = all ? list : list.slice(0, first);
    box.innerHTML = `<div class="gallery">${shown.map(d => {
      const face = d.length > 1 ? centralFace(d, n) : null;
      const tip = face ? ` data-tip="A ${FACE_LABELS[face.length - 1]} touches the roof."` : '';
      return `<span class="cell"${tip}>${renderSubdigon(d, n, { size, highlightCentral: roofPiece, decorative: true })}</span>`;
    }).join('')}</div>${shown.length < list.length ? `<button type="button" class="more">Show all ${list.length}</button>` : ''}`;
    box.querySelector('.more')?.addEventListener('click', () => draw(true));
  };
  draw(list.length <= first + 8);
}

/* ---------- count the pictures ---------- */
if (typeof document !== 'undefined' && document.getElementById('mix-steppers')) {
  const mix = { 2: 2, 3: 1, 4: 0, 5: 0 };
  $('mix-steppers').innerHTML = [2, 3, 4, 5].map(k => `
    <div class="stepper" role="group" aria-label="${FACE_LABELS[k]}s">
      <span class="swatch face-${k + 1}"></span><span class="stepper-name">${FACE_LABELS[k]}s</span>
      <button type="button" data-k="${k}" data-d="-1" aria-label="one fewer ${FACE_LABELS[k]}">−</button>
      <output data-count="${k}">0</output>
      <button type="button" data-k="${k}" data-d="1" aria-label="one more ${FACE_LABELS[k]}">+</button>
    </div>`).join('');

  const draw = () => {
    for (const k of [2, 3, 4, 5]) {
      $('mix-steppers').querySelector(`[data-count="${k}"]`).textContent = mix[k];
      $('mix-steppers').querySelector(`[data-k="${k}"][data-d="-1"]`).disabled = mix[k] === 0;
      $('mix-steppers').querySelector(`[data-k="${k}"][data-d="1"]`).disabled = vertexCount({ ...mix, [k]: mix[k] + 1 }) > 9;
    }
    const m = Object.fromEntries(Object.entries(mix).filter(([, c]) => c));
    const n = vertexCount(m), C = hyperCatalan(m);
    let top = 0, bottom = 1;
    for (const [k, c] of Object.entries(m)) { top += k * c; bottom += (k - 1) * c; }
    $('mix-count').innerHTML = faceCount(m) === 0
      ? '<b>1</b> picture: the roof on its own, with nothing hanging from it'
      : `<b>${C}</b> picture${C === 1n ? '' : 's'} on a polygon with ${n} sides
         <span class="aside">${top}! ÷ (${bottom}! · ${Object.values(m).map(c => c + '!').join(' · ')})</span>`;
    gallery($('mix-gallery'), picturesOf(m), n);
  };
  $('mix-steppers').addEventListener('click', e => {
    const b = e.target.closest('button');
    if (!b) return;
    mix[b.dataset.k] += +b.dataset.d;
    draw();
  });
  draw();
}

/* ---------- the same counts, as a series ---------- */
// within a polygon size: more pieces first, then smaller shapes, as in the papers
export function termsOfSize(n, ks = [2, 3, 4, 5, 6]) {
  const widest = m => Math.max(0, ...Object.keys(m).map(Number));
  return typeVectors(ks, n)
    .filter(m => vertexCount(m) === n)
    .sort((a, b) => faceCount(b) - faceCount(a) || widest(a) - widest(b) || (b[2] || 0) - (a[2] || 0));
}

export function seriesHTML(coefficient, sizes, openKey) {
  // every line that wraps starts with its plus sign
  const plus = '<span class="plus">+</span>';
  return sizes.map((n, i) => {
    const terms = termsOfSize(n).map(m => {
      const key = typeKey(m) || 'null', C = coefficient(m);
      return termButton(key, `${C === 1n && n > 2 ? '' : C}${n === 2 ? '' : termHTML(m)}`, key === openKey);
    });
    const many = terms.length > 1;
    const bits = terms.map((t, j) => `<span class="bit">${i || j ? plus : ''}${many && !j ? '(' : ''}${t}${many && j === terms.length - 1 ? ')' : ''}</span>`);
    if (i === sizes.length - 1) bits.push('<span class="plus">+ ⋯</span>');
    return `<span class="bracket">${bits.join('')}</span>`;
  }).join('');
}

if (typeof document !== 'undefined' && document.getElementById('series-line')) {
  let open = null;
  const line = $('series-line'), box = $('series-pictures');
  line.innerHTML = `<span class="math"><b>S</b> =</span> ${seriesHTML(hyperCatalan, [2, 3, 4, 5, 6, 7], null)}`;
  line.addEventListener('click', e => {
    const b = e.target.closest('.term');
    if (!b) return;
    open = open === b.dataset.key ? null : b.dataset.key;
    line.querySelectorAll('.term').forEach(t => t.setAttribute('aria-pressed', String(t.dataset.key === open)));
    box.hidden = !open;
    if (!open) return;
    const m = typeFromKey(open), C = hyperCatalan(m);
    $('series-says').innerHTML = `<b>${C}</b> picture${C === 1n ? '' : 's'}: ${describeType(m)}${vertexCount(m) > 2 ? `, on a polygon with ${vertexCount(m)} sides` : ''}`;
    gallery($('series-gallery'), picturesOf(m), vertexCount(m));
    box.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  });
}
