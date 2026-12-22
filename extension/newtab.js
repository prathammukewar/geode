import { typeVectors, vertexCount, faceCount, hyperCatalan, subdigonsOfType, typeKey } from './subdigons.js';
import { renderSubdigon, describeType, termHTML } from './viz.js';

// The date picks the picture, so everyone sees the same one on the same day.
function hash(text) {
  let h = 2166136261;
  for (const ch of text) h = Math.imul(h ^ ch.codePointAt(0), 16777619) >>> 0;
  return h;
}

// The reader's own calendar day. toISOString would switch over at midnight in
// London, which is early evening in Boston.
const now = new Date();
const day = [now.getFullYear(), now.getMonth() + 1, now.getDate()].map(n => String(n).padStart(2, '0')).join('-');

const mixes = typeVectors([2, 3, 4, 5], 8).filter(m => faceCount(m) >= 2);
const m = mixes[hash(day) % mixes.length];
const all = subdigonsOfType(m);
const picture = all[hash(day + typeKey(m)) % all.length];
const count = hyperCatalan(m);
const title = describeType(m);

document.getElementById('date').textContent = now.toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' });
document.getElementById('figure').innerHTML = renderSubdigon(picture, vertexCount(m), { size: 280 });
document.getElementById('title').textContent = title;
document.getElementById('detail').innerHTML =
  `There are ${count.toLocaleString('en-US')} ways to cut a polygon with ${vertexCount(m)} sides into these pieces. This is one of them.
   In the series they add up to the term <span class="math">${count}${termHTML(m)}</span>.`;
