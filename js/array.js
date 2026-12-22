// The Geode array G, from S − 1 = (t2 + t3 + t4 + ⋯) · G, one pentagon layer at
// a time.

import { geodeEntry } from './subdigons.js';
import { choices } from './dom.js';

function drawLayer(pentagons) {
  const size = pentagons ? 4 : 5; // the numbers get long fast
  const cell = (a, b) => `<td${pentagons === 0 && (a === 0 || b === 0) ? ' class="known"' : ''}>${geodeEntry(a, b, pentagons).toLocaleString('en-US')}</td>`;
  document.getElementById('geode-table').innerHTML = `
    <thead><tr><th scope="col"><span class="sr-only">triangles down, quadrilaterals across</span></th>
      ${Array.from({ length: size }, (_, b) => `<th scope="col">${b}</th>`).join('')}</tr></thead>
    <tbody>${Array.from({ length: size }, (_, a) => `<tr><th scope="row">${a}</th>${Array.from({ length: size }, (_, b) => cell(a, b)).join('')}</tr>`).join('')}</tbody>`;
}

if (typeof document !== 'undefined' && document.getElementById('geode-table')) {
  choices(document.getElementById('geode-layer'), [0, 1, 2, 3].map(c => ({ value: c, label: c === 0 ? 'None' : String(c) })), 0, drawLayer);
  drawLayer(0);
}
