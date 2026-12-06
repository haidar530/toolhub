import { h, button, copyButton, field, selectEl } from '../ui.js';
import { reverseChars, reverseWords, reverseEachWord, reverseLines } from '../../engines/text-processing/transform.js';
export default (root) => {
  const input = h('textarea', { style: { minHeight: '140px' }, 'aria-label': 'Text to reverse', placeholder: 'Type or paste text…' }); const out = h('textarea', { readOnly: true, style: { minHeight: '140px' }, 'aria-label': 'Reversed text' });
  const mode = selectEl([['chars', 'Reverse all characters'], ['words', 'Reverse word order'], ['each', 'Reverse letters in each word'], ['lines', 'Reverse line order']], 'chars');
  const fns = { chars: reverseChars, words: reverseWords, each: reverseEachWord, lines: reverseLines };
  const run = () => { out.value = fns[mode.value](input.value); }; [input, mode].forEach((e) => e.addEventListener('input', run));
  root.append(field('Mode', mode), input, h('div', { class: 'field', style: { marginTop: '1rem' } }, h('label', {}, 'Result'), out), h('div', { class: 'actions' }, copyButton(() => out.value), button('Clear', () => { input.value = ''; run(); }))); run();
};
