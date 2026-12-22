// The finite identity for a single face shape, checked in whole-number
// arithmetic: cut S short, put the stump back into the equation, and watch
// everything up to the cut cancel.

import { hyperCatalan } from './subdigons.js';
import { residualCoeffs } from './solver.js';
import { choices } from './dom.js';

const fid = { k: 2, D: 5 };
const fidEl = id => document.getElementById(id);
const tPow = (k, n) => (n === 0 ? '' : `<i>t</i><sub>${k}</sub>` + (n > 1 ? `<sup>${n}</sup>` : ''));

// a sum that only breaks in front of a plus sign
const summed = terms => terms.map((t, i) => `<span class="pair">${i ? '+ ' : ''}${t}</span>`).join(' ');

function drawIdentity() {
  const { k, D } = fid;
  fidEl('fid-cut').textContent = D;
  const stump = [];
  for (let n = 0; n <= D; n++) {
    const c = hyperCatalan(n ? { [k]: n } : {});
    stump.push(`${n && c === 1n ? '' : c}${tPow(k, n)}`);
  }
  fidEl('fid-series').innerHTML = `<b>S</b> cut at ${D} = ${summed(stump)}`;
  const left = residualCoeffs(k, D, hyperCatalan);
  fidEl('fid-residual').innerHTML = `1 − <b>S</b> + ${tPow(k, 1)}<b>S</b><sup>${k}</sup> = ` +
    summed([...left.slice(0, D + 1).map((c, n) => `<span class="zero">${c}${tPow(k, n)}</span>`),
      `<b class="survivor">${left[D + 1]}${tPow(k, D + 1)}</b>`, '⋯']);
  fidEl('fid-says').innerHTML = `The first number left standing is ${left[D + 1]}, which is the next one in the series.`;
}

if (typeof document !== 'undefined' && document.getElementById('fid-shape')) {
  choices(fidEl('fid-shape'), [2, 3, 4].map(k => ({ value: k, label: ['Triangles', 'Quadrilaterals', 'Pentagons'][k - 2] })),
    fid.k, k => { fid.k = k; drawIdentity(); });
  fidEl('fid-slider').addEventListener('input', e => { fid.D = +e.target.value; drawIdentity(); });
  drawIdentity();
}
