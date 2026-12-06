import { h, copyButton } from '../ui.js';
import { STYLES, convert, strike, underline, upsideDown } from '../../engines/text-processing/unicode-styles.js';
export default (root) => {
  const input = h('input', { type: 'text', value: 'Hello World', 'aria-label': 'Your text', maxLength: 500, placeholder: 'Type your text…' }); const list = h('div', { class: 'grid', style: { marginTop: '1rem' } });
  const rows = [...Object.entries(STYLES).map(([k, s]) => [s.name, (t) => convert(t, k)]), ['Strikethrough', strike], ['Underline', underline], ['Upside down', upsideDown]];
  function render() { const t = input.value || 'Hello World'; list.replaceChildren(...rows.map(([name, fn]) => { const v = fn(t); return h('div', { class: 'card', style: { padding: '.75rem 1rem', display: 'flex', gap: '1rem', alignItems: 'center', justifyContent: 'space-between' } }, h('div', { style: { minWidth: 0 } }, h('div', { class: 'hint' }, name), h('div', { style: { fontSize: '1.25rem', overflowWrap: 'anywhere' }, lang: 'en' }, v)), copyButton(() => v)); })); }
  input.addEventListener('input', render);
  root.append(h('label', { class: 'sr-only', for: 'fancy-in' }, 'Your text'), Object.assign(input, { id: 'fancy-in' }), h('p', { class: 'hint', style: { marginTop: '.5rem' } }, 'These are Unicode symbols, not real fonts. Some apps, fonts or screen readers may not display or read them correctly. Accented letters and punctuation are left unchanged.'), list);
  render();
};
