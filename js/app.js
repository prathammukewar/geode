// Page wiring that belongs to no single figure: theme, links into sections,
// copying the citation, embedding, and the check the page runs on itself.

import { typeOf, typeKey, hyperCatalan } from './subdigons.js';
import { $, flash, typeFromKey } from './dom.js';
import { cuttings } from './pictures.js';
import './solve.js';
import './paneling.js';
import './identity.js';
import './powers.js';
import './words.js';
import './array.js';
import './tips.js';

/* ---------- theme: follow the system, or light, or dark ---------- */
{
  const page = document.documentElement, button = $('theme');
  const names = { '': 'Theme: auto', light: 'Theme: light', dark: 'Theme: dark' };
  const show = () => { button.textContent = names[page.dataset.theme || '']; };
  try { const saved = localStorage.getItem('geode-theme'); if (names[saved]) page.dataset.theme = saved; } catch { /* no storage */ }
  show();
  button.addEventListener('click', () => {
    const next = { '': 'light', light: 'dark', dark: '' }[page.dataset.theme || ''];
    if (next) page.dataset.theme = next; else delete page.dataset.theme;
    try { if (next) localStorage.setItem('geode-theme', next); else localStorage.removeItem('geode-theme'); } catch { /* fine */ }
    show();
  });
}

/* ---------- links into the page ---------- */
// Names from earlier versions of the page still work.
const MOVED = { playground: 'solve', 'playground-plate': 'solve', region: 'when', story: 'how', series: 'series-plate', 'papers-work': 'further', contents: 'how' };
function placeFor(id) {
  const target = document.getElementById(MOVED[id] || id);
  target?.closest('details')?.setAttribute('open', '');
  return target;
}
// Jump there and hold on while fonts and figures settle, until the reader moves.
function landOn(target) {
  let moved = false;
  for (const type of ['wheel', 'touchstart', 'keydown', 'mousedown']) window.addEventListener(type, () => { moved = true; }, { once: true, passive: true });
  const land = () => { if (!moved) target.scrollIntoView({ block: 'start', behavior: 'instant' }); };
  land();
  window.addEventListener('load', land, { once: true });
  document.fonts?.addEventListener('loadingdone', land);
  for (const ms of [400, 1200, 2500]) setTimeout(land, ms);
}
const placeInAddress = () => {
  let id = '';
  try { id = decodeURIComponent(location.hash.slice(1)); } catch { /* malformed */ }
  return id && !id.includes('=') ? placeFor(id) : null;
};
{
  const target = placeInAddress();
  if (target) landOn(target);
  window.addEventListener('hashchange', () => placeInAddress()?.scrollIntoView({ block: 'start' }));
  window.addEventListener('load', () => setTimeout(() => document.documentElement.classList.add('settled'), 3000));
}

/* ---------- one figure on its own, for an iframe ---------- */
{
  const wanted = new URLSearchParams(location.search).get('embed');
  const figure = wanted && placeFor(wanted)?.closest('[data-embed]');
  if (figure) {
    document.body.classList.add('embed');
    for (let node = figure; node !== document.body; node = node.parentElement) node.classList.add('embed-path');
    figure.insertAdjacentHTML('beforeend', `<p class="embed-foot"><a href="${location.origin + location.pathname}" target="_top">From Geode, by Pratham Mukewar</a></p>`);
  }
}

/* ---------- copying ---------- */
$('copy-bibtex')?.addEventListener('click', e => {
  const b = e.currentTarget;
  navigator.clipboard.writeText($('bibtex').textContent).then(() => flash(b, 'Copied')).catch(() => flash(b, 'Select the text above'));
});
$('copy-embed')?.addEventListener('click', e => {
  const b = e.currentTarget;
  navigator.clipboard.writeText('<iframe src="https://prathammukewar.github.io/geode/?embed=explorer" width="100%" height="640" style="border:0" title="Geode: count the pictures"></iframe>')
    .then(() => flash(b, 'Copied')).catch(() => flash(b, 'Copying is blocked here'));
});

/* ---------- the page checks its own counts ---------- */
{
  let checks = 0, wrong = 0;
  for (let n = 3; n <= 8; n++) {
    const tally = new Map();
    for (const d of cuttings(n)) { const key = typeKey(typeOf(d)); tally.set(key, (tally.get(key) || 0) + 1); }
    for (const [key, count] of tally) { checks++; if (hyperCatalan(typeFromKey(key)) !== BigInt(count)) wrong++; }
  }
  $('self-check').textContent = wrong ? `${wrong} of ${checks} counts disagree with the formula. Please tell me.`
    : `It just drew every way to cut polygons with up to 8 sides, and all ${checks} counts match the formula.`;
}
