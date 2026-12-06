import { h, button, copyButton, download } from '../ui.js';
import { CASES } from '../../engines/text-processing/transform.js';
const LABELS = { upper: 'UPPER CASE', lower: 'lower case', title: 'Title Case', sentence: 'Sentence case', camel: 'camelCase', pascal: 'PascalCase', snake: 'snake_case', kebab: 'kebab-case', constant: 'CONSTANT_CASE', alternating: 'aLtErNaTiNg', inverse: 'iNVERSE' };
export default (root) => {
  const input = h('textarea', { style: { minHeight: '150px' }, 'aria-label': 'Text to convert', placeholder: 'Type or paste your text here…' });
  const output = h('textarea', { readOnly: true, style: { minHeight: '150px' }, 'aria-label': 'Converted text' });
  const btns = Object.keys(CASES).map((k) => button(LABELS[k], () => { output.value = CASES[k](input.value); }, 'btn-secondary btn-sm'));
  root.append(input, h('div', { class: 'actions', role: 'group', 'aria-label': 'Choose a case' }, btns), h('div', { class: 'field', style: { marginTop: '1rem' } }, h('label', {}, 'Result'), output), h('div', { class: 'actions' }, copyButton(() => output.value), button('Download .txt', () => download(new Blob([output.value], { type: 'text/plain;charset=utf-8' }), 'converted.txt')), button('Use result as input', () => { input.value = output.value; }), button('Clear', () => { input.value = ''; output.value = ''; })));
};
