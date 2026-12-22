// Hover help. Anything with data-tip explains itself on hover, on keyboard
// focus, or on tap if it is a word in the text. One tooltip element is shared
// and tied to its target with aria-describedby while it shows.

const tipBox = document.createElement('div');
tipBox.id = 'tip';
tipBox.setAttribute('role', 'tooltip');
tipBox.hidden = true;
document.body.appendChild(tipBox);
let tipFor = null, tipSince = 0;

function placeTip() {
  const r = tipFor.getBoundingClientRect();
  tipBox.style.left = tipBox.style.top = '0px';
  const w = tipBox.offsetWidth, h = tipBox.offsetHeight;
  const left = Math.max(8, Math.min(window.innerWidth - w - 8, r.left + r.width / 2 - w / 2));
  const top = r.top - h - 8 < 8 ? r.bottom + 8 : r.top - h - 8;
  tipBox.style.left = `${left + window.scrollX}px`;
  tipBox.style.top = `${top + window.scrollY}px`;
}
function showTip(el) {
  if (tipFor === el) return;
  hideTip();
  tipFor = el;
  tipSince = performance.now();
  tipBox.textContent = el.dataset.tip;
  tipBox.hidden = false;
  placeTip();
  el.setAttribute('aria-describedby', 'tip');
}
function hideTip() {
  tipFor?.removeAttribute('aria-describedby');
  tipFor = null;
  tipBox.hidden = true;
}

document.querySelectorAll('dfn[data-tip]').forEach(el => el.setAttribute('tabindex', '0'));
document.addEventListener('mouseover', e => {
  const el = e.target.closest('[data-tip]');
  if (el) showTip(el); else if (tipFor) hideTip();
});
document.addEventListener('focusin', e => {
  const el = e.target.closest('[data-tip]');
  // a mouse press also focuses; only speak up for the keyboard
  if (el && el.matches(':focus-visible')) showTip(el);
});
document.addEventListener('focusout', hideTip);
document.addEventListener('click', e => {
  const word = e.target.closest('dfn[data-tip]');
  if (!word) return hideTip();
  // a tap sends mouseover first, which has just opened it
  if (tipFor === word && performance.now() - tipSince > 400) hideTip(); else showTip(word);
});
document.addEventListener('keydown', e => { if (e.key === 'Escape') hideTip(); });
window.addEventListener('scroll', () => { if (tipFor) placeTip(); }, { passive: true });
