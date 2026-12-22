// Small helpers shared by the interactive figures.

export const $ = id => document.getElementById(id);

// A row of buttons where one is pressed. Built once: later changes only move
// the pressed state, so keyboard focus stays where it was.
export function choices(box, items, value, onPick) {
  box.innerHTML = items.map((it, i) =>
    `<button type="button" class="choice" data-i="${i}"${it.tip ? ` data-tip="${it.tip}"` : ''}>${it.label}</button>`).join('');
  const buttons = [...box.children];
  const set = v => buttons.forEach((b, i) => b.setAttribute('aria-pressed', String(items[i].value === v)));
  buttons.forEach((b, i) => b.addEventListener('click', () => { set(items[i].value); onPick(items[i].value); }));
  set(value);
  return set;
}

// A series written as clickable terms. Clicking one opens its pictures.
export function termButton(key, html, pressed) {
  return `<button type="button" class="term" data-key="${key}" aria-pressed="${pressed}">${html}</button>`;
}

export function typeFromKey(key) {
  const m = {};
  if (key && key !== 'null') for (const part of key.split(',')) { const [k, c] = part.split(':').map(Number); m[k] = c; }
  return m;
}

// Say something on a button for a moment, then put its label back.
export function flash(button, text) {
  if (!button.dataset.label) button.dataset.label = button.textContent;
  button.textContent = text;
  clearTimeout(button.flashTimer);
  button.flashTimer = setTimeout(() => { button.textContent = button.dataset.label; }, 1800);
}
