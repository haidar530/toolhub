import { h, button, statusBox, copyButton, seg } from '../ui.js';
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
  const keys = [['sin(', 'sin', 'sine'], ['cos(', 'cos', 'cosine'], ['tan(', 'tan', 'tangent'], ['(', '(', 'open bracket'], [')', ')', 'close bracket'],
    ['asin(', 'sin⁻¹', 'inverse sine'], ['acos(', 'cos⁻¹', 'inverse cosine'], ['atan(', 'tan⁻¹', 'inverse tangent'], ['^', 'xʸ', 'power'], ['^2', 'x²', 'square'],
    ['!', 'n!', 'factorial'], ['ln(', 'ln', 'natural logarithm'], ['log(', 'log', 'logarithm base 10'], ['sqrt(', '√', 'square root'], ['abs(', '|x|', 'absolute value'],
    ['pi', 'π', 'pi'], ['e', 'e', 'Euler’s number'], ['exp(', 'eˣ', 'e to the power'], ['ans', 'Ans', 'previous answer'], ['%', '%', 'percent'],
    ['7', '7'], ['8', '8'], ['9', '9'], ['/', '÷', 'divide'], [' mod ', 'mod', 'modulo (remainder)'],
    ['4', '4'], ['5', '5'], ['6', '6'], ['*', '×', 'multiply'], ['-', '−', 'minus'],
    ['1', '1'], ['2', '2'], ['3', '3'], ['+', '+', 'plus'], ['.', '.', 'decimal point'],
    ['0', '0']];
  const pad = h('div', { style: { display: 'grid', gridTemplateColumns: 'repeat(5,minmax(0,1fr))', gap: '.35rem', margin: '1rem 0' } }, keys.map(([v, l, name]) => button(l, () => insert(v), 'btn-secondary btn-sm', { 'aria-label': name ? `${l} (${name})` : l, style: 'padding:.35rem .1rem;min-width:0' })));
  const mode = seg([['deg', 'Degrees (DEG)'], ['rad', 'Radians (RAD)']], 'deg', (v) => { angle = v; modeNote.textContent = `Angle mode: ${v === 'deg' ? 'degrees' : 'radians'} – sin(90) = ${formatNumber(evaluate('sin(90)', { angle: v }))}`; }, 'Angle unit');
  const modeNote = h('span', { class: 'hint', 'aria-live': 'polite' }, 'Angle mode: degrees – sin(90) = 1');
  const del = () => { const s = input.selectionStart ?? input.value.length, e = input.selectionEnd ?? s; if (s !== e) input.setRangeText('', s, e, 'end'); else if (s > 0) input.setRangeText('', s - 1, s, 'end'); input.focus(); };
  root.append(h('div', { class: 'row', style: { alignItems: 'center', marginBottom: '.75rem' } }, mode, modeNote), input, h('div', { style: { margin: '.75rem 0' } }, h('span', { class: 'hint' }, 'Result'), result), msg, pad,
    h('div', { class: 'actions' }, button('=', calc, 'btn-primary', { 'aria-label': '= calculate' }), button('Delete', del, 'btn-secondary', { 'aria-label': 'Delete the character before the cursor' }), button('Clear', () => { input.value = ''; result.textContent = '0'; msg.clear(); input.focus(); }, 'btn-secondary', { 'aria-label': 'Clear the expression' }), copyButton(() => result.textContent)),
    h('p', { class: 'hint' }, 'Type or tap. Supported: + − × ÷ ^ % (percent, or remainder when followed by a number), mod, n!, brackets, √16, sin 30, x², π, e and Ans. Implicit multiplication is allowed: 2(3+4), 2π. Note that 1/2π is read as (1/2)×π; write 1/(2π) for one over two pi.'),
    h('h2', { style: { fontSize: '1.05rem', marginTop: '1.25rem' } }, 'History'), histEl);
};
