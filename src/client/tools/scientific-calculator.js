import { h, button, statusBox, copyButton } from '../ui.js';
import { evaluate, formatNumber } from '../../engines/calculations/math.js';
export default (root) => {
  let angle = 'deg'; const history = [];
  const input = h('input', { type: 'text', class: 'mono', 'aria-label': 'Expression', placeholder: 'e.g. sin(30) + sqrt(16) * 2^3', autocomplete: 'off', spellcheck: false, style: { fontSize: '1.3rem', minHeight: '56px' } });
  const result = h('div', { class: 'big-result', 'aria-live': 'polite' }, '0'); const msg = statusBox(); const histEl = h('ol', { 'aria-label': 'History', style: { margin: 0 } });
  const insert = (t) => { const s = input.selectionStart ?? input.value.length, e = input.selectionEnd ?? s; input.setRangeText(t, s, e, 'end'); input.focus(); };
  function calc() {
    msg.clear();
    try { const v = evaluate(input.value.replace(/\bans\b/gi, () => (history.length ? `(${history[0].r})` : '0')), { angle }); const r = formatNumber(v); result.textContent = r; history.unshift({ e: input.value, r }); histEl.replaceChildren(...history.slice(0, 8).map((x) => h('li', {}, `${x.e} = ${x.r}`))); }
    catch (e) { msg.set('err', e.message); }
  }
  input.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); calc(); } });
  const keys = [['sin(', 'sin'], ['cos(', 'cos'], ['tan(', 'tan'], ['(', '('], [')', ')'], ['asin(', 'sin⁻¹'], ['acos(', 'cos⁻¹'], ['atan(', 'tan⁻¹'], ['^', 'xʸ'], ['!', 'n!'], ['ln(', 'ln'], ['log(', 'log'], ['sqrt(', '√'], ['pi', 'π'], ['e', 'e'], ['7', '7'], ['8', '8'], ['9', '9'], ['/', '÷'], ['%', 'mod'], ['4', '4'], ['5', '5'], ['6', '6'], ['*', '×'], ['abs(', '|x|'], ['1', '1'], ['2', '2'], ['3', '3'], ['-', '−'], ['exp(', 'eˣ'], ['0', '0'], ['.', '.'], ['ans', 'Ans'], ['+', '+']];
  const pad = h('div', { style: { display: 'grid', gridTemplateColumns: 'repeat(5,minmax(0,1fr))', gap: '.35rem', margin: '1rem 0' } }, keys.map(([v, l]) => button(l, () => insert(v), 'btn-secondary btn-sm', { 'aria-label': l, style: 'padding:.35rem .1rem;min-width:0' })));
  const deg = h('button', { type: 'button', class: 'btn btn-secondary', 'aria-pressed': 'true', onclick: () => { angle = angle === 'deg' ? 'rad' : 'deg'; deg.textContent = angle === 'deg' ? 'Degrees' : 'Radians'; deg.setAttribute('aria-pressed', angle === 'deg'); } }, 'Degrees');
  root.append(input, h('div', { style: { margin: '.75rem 0' } }, h('span', { class: 'hint' }, 'Result'), result), msg, pad,
    h('div', { class: 'actions' }, button('=', calc, 'btn-primary', { 'aria-label': 'Calculate' }), button('Backspace', () => { input.value = input.value.slice(0, -1); input.focus(); }), button('Clear', () => { input.value = ''; result.textContent = '0'; msg.clear(); input.focus(); }), deg, copyButton(() => result.textContent)),
    h('h2', { style: { fontSize: '1.05rem', marginTop: '1.25rem' } }, 'History'), histEl);
};
