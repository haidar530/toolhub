import { h, copyButton } from '../ui.js';
import { STYLES, convert } from '../../engines/text-processing/unicode-styles.js';
export default (root) => {
  const input = h('input', { type: 'text', id: 'cur-in', value: 'Beautiful day', maxLength: 500, 'aria-label': 'Your text' }); const list = h('div', { class: 'grid', style: { marginTop: '1rem' } });
  const rows = [['Script (cursive)', 'script'], ['Bold script (cursive)', 'boldScript'], ['Fraktur (old English)', 'fraktur'], ['Bold fraktur', 'boldFraktur']];
  function render() { const t = input.value || 'Beautiful day'; list.replaceChildren(...rows.map(([name, k]) => { const v = convert(t, k); return h('div', { class: 'card', style: { padding: '.75rem 1rem', display: 'flex', gap: '1rem', alignItems: 'center', justifyContent: 'space-between' } }, h('div', { style: { minWidth: 0 } }, h('div', { class: 'hint' }, name), h('div', { style: { fontSize: '1.4rem', overflowWrap: 'anywhere' } }, v)), copyButton(() => v)); })); }
  input.addEventListener('input', render);
  root.append(input, h('p', { class: 'hint', style: { marginTop: '.5rem' } }, 'Cursive text here uses Unicode “mathematical script” characters. It is not a handwriting font and some platforms may show boxes instead of letters. Digits are not available in the script style.'), list); render();
};
