import { h, button, copyButton, stat, statusBox } from '../ui.js';
import { dedupeLines } from '../../engines/text-processing/transform.js';
export default (root) => {
  const input = h('textarea', { style: { minHeight: '180px' }, 'aria-label': 'List with possible duplicates', placeholder: 'One item per line…' });
  const output = h('textarea', { readOnly: true, style: { minHeight: '180px' }, 'aria-label': 'Result without duplicates' });
  const opt = (label, on = false) => { const c = h('input', { type: 'checkbox', checked: on }); c.addEventListener('change', run); return [h('label', { class: 'check' }, c, label), c]; };
  const [l1, cs] = opt('Case sensitive', true), [l2, tr] = opt('Trim whitespace'), [l3, em] = opt('Remove empty lines'), [l4, so] = opt('Sort A–Z');
  const stats_ = h('div', { class: 'stats', 'aria-live': 'polite' });
  function run() { const r = dedupeLines(input.value, { caseSensitive: cs.checked, trim: tr.checked, removeEmpty: em.checked, sort: so.checked }); output.value = r.text; stats_.replaceChildren(stat('Lines kept', r.kept), stat('Lines removed', r.removed)); }
  input.addEventListener('input', run);
  root.append(input, h('div', { class: 'row', style: { margin: '.75rem 0' } }, l1, l2, l3, l4), h('div', { class: 'field' }, h('label', {}, 'Result'), output), stats_, h('div', { class: 'actions' }, copyButton(() => output.value), button('Clear', () => { input.value = ''; run(); })));
  run();
};
