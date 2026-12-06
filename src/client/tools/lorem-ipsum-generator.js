import { h, button, copyButton, field, selectEl, numberInput, download } from '../ui.js';
import { lorem } from '../../engines/text-processing/lorem.js';
export default (root) => {
  const unit = selectEl([['paragraphs', 'Paragraphs'], ['sentences', 'Sentences'], ['words', 'Words']], 'paragraphs'); const count = numberInput(3, { min: 1, max: 200, step: 1 });
  const start = h('input', { type: 'checkbox', checked: true }); const out = h('textarea', { readOnly: true, style: { minHeight: '260px' }, 'aria-label': 'Generated placeholder text' });
  let seed = 7; const gen = () => { out.value = lorem({ unit: unit.value, count: Number(count.value) || 1, startWithLorem: start.checked, seed }); };
  [unit, count, start].forEach((e) => e.addEventListener('input', gen));
  root.append(h('div', { class: 'row' }, field('Generate', unit), field('Amount', count, 'Up to 200 paragraphs or sentences, 5,000 words.')), h('label', { class: 'check' }, start, 'Start with “Lorem ipsum dolor sit amet”'), h('div', { class: 'actions' }, button('Generate again', () => { seed = (seed * 31 + 11) % 100000; gen(); }, 'btn-primary'), copyButton(() => out.value), button('Download .txt', () => download(new Blob([out.value], { type: 'text/plain;charset=utf-8' }), 'lorem-ipsum.txt'))), out);
  gen();
};
