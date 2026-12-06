import { h, button, copyButton, download, field, numberInput } from '../ui.js';
import { generate } from '../../engines/developer/uuid.js';
export default (root) => {
  const count = numberInput(5, { min: 1, max: 1000, step: 1 }); const up = h('input', { type: 'checkbox' }), hy = h('input', { type: 'checkbox', checked: true }), br = h('input', { type: 'checkbox' });
  const out = h('textarea', { class: 'mono', readOnly: true, style: { minHeight: '200px' }, 'aria-label': 'Generated UUIDs' });
  const gen = () => { out.value = generate(Number(count.value) || 1, { uppercase: up.checked, hyphens: hy.checked, braces: br.checked }).join('\n'); };
  root.append(h('div', { class: 'row' }, field('How many (1–1000)', count)), h('div', { class: 'row' }, h('label', { class: 'check' }, up, 'Uppercase'), h('label', { class: 'check' }, hy, 'Hyphens'), h('label', { class: 'check' }, br, 'Braces { }')), h('div', { class: 'actions' }, button('Generate', gen, 'btn-primary'), copyButton(() => out.value, 'Copy all'), button('Download .txt', () => download(new Blob([out.value], { type: 'text/plain' }), 'uuids.txt'))), out);
  [up, hy, br].forEach((e) => e.addEventListener('change', gen)); gen();
};
