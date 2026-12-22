// Two results from Rubine and Mukewar (2025) about the piece at the roof.
// Theorem 5 counts pictures by that piece. Theorems 6 and 7 do the same for
// powers of the series. Both figures count the pictures one by one and set the
// count beside the formula.

import { hyperCatalan, vertexCount, edgeCount, typeKey, powerCoeff, centralCount, centralFace } from './subdigons.js';
import { describeType, termHTML } from './viz.js';
import { choices, typeFromKey } from './dom.js';
import { FACE_LABELS, picturesOf, gallery, seriesHTML } from './pictures.js';

const pwEl = id => document.getElementById(id);

const ROOF_MIXES = [{ 2: 2, 3: 1 }, { 2: 1, 3: 1 }, { 2: 2, 4: 1 }, { 2: 1, 3: 1, 4: 1 }];
function drawRoofMix(i) {
  const m = ROOF_MIXES[i], n = vertexCount(m), total = hyperCatalan(m), list = picturesOf(m);
  pwEl('roof-groups').innerHTML = Object.keys(m).map(k => {
    const r = +k, here = list.filter(d => centralFace(d, n).length === r + 1);
    return `<div class="roof-group"><p class="says"><b>${here.length}</b> of ${total} have a ${FACE_LABELS[r]} at the roof
      <span class="aside">${r} · ${m[r]} · ${total} ÷ ${edgeCount(m) - 1} = ${centralCount(m, r)}</span></p><div data-r="${r}"></div></div>`;
  }).join('');
  pwEl('roof-groups').querySelectorAll('[data-r]').forEach(box =>
    gallery(box, list.filter(d => centralFace(d, n).length === +box.dataset.r + 1), n, { first: 14, size: 84, roofPiece: true }));
}

const pw = { r: 2, open: null };
function drawPower() {
  pwEl('pow-line').innerHTML = `<span class="math"><b>S</b><sup>${pw.r}</sup> =</span> ${seriesHTML(m => powerCoeff(pw.r, m), [2, 3, 4, 5], pw.open)}`;
}
function drawPowerPictures() {
  pwEl('pow-pictures').hidden = !pw.open;
  if (!pw.open) return;
  const m = typeFromKey(pw.open), r = pw.r;
  const big = { ...m, [r]: (m[r] || 0) + 1 }, n = vertexCount(big);
  const kept = picturesOf(big).filter(d => centralFace(d, n).length === r + 1);
  pwEl('pow-says').innerHTML = `<b>${kept.length}</b> of the ${hyperCatalan(big)} pictures made of ${describeType(big)} have a ${FACE_LABELS[r]} at the roof
    <span class="aside">${r} · ${r - 2 + edgeCount(m)}! ÷ (${r - 2 + vertexCount(m)}!${Object.values(m).map(c => ` · ${c}!`).join('')}) = ${powerCoeff(r, m)}</span>`;
  gallery(pwEl('pow-gallery'), kept, n, { first: 21, size: 84, roofPiece: true });
}

if (typeof document !== 'undefined' && document.getElementById('roof-mix')) {
  choices(pwEl('roof-mix'), ROOF_MIXES.map((m, i) => ({ value: i, label: describeType(m) })), 0, drawRoofMix);
  drawRoofMix(0);
}
if (typeof document !== 'undefined' && document.getElementById('pow-choose')) {
  choices(pwEl('pow-choose'), [2, 3, 4].map(r => ({ value: r, label: `<span class="math"><b>S</b><sup>${r}</sup></span>`, tip: `Counts pictures with a ${FACE_LABELS[r]} at the roof.` })),
    pw.r, r => { pw.r = r; pw.open = null; drawPower(); drawPowerPictures(); });
  pwEl('pow-line').addEventListener('click', e => {
    const b = e.target.closest('.term');
    if (!b) return;
    pw.open = pw.open === b.dataset.key ? null : b.dataset.key;
    pwEl('pow-line').querySelectorAll('.term').forEach(t => t.setAttribute('aria-pressed', String(t.dataset.key === pw.open)));
    drawPowerPictures();
  });
  drawPower();
}
