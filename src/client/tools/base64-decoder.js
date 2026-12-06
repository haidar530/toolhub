import { h, button, copyButton, download, field, statusBox } from '../ui.js';
import { decode } from '../../engines/developer/base64.js';
export default (root) => {
  const input = h('textarea', { class: 'mono', style: { minHeight: '180px' }, 'aria-label': 'Base64 to decode', placeholder: 'Paste Base64 (standard or URL-safe)…' }); const out = h('textarea', { readOnly: true, style: { minHeight: '180px' }, 'aria-label': 'Decoded text' }); const msg = statusBox();
  const run = () => { msg.clear(); out.value = ''; if (!input.value.trim()) return; try { out.value = decode(input.value); } catch (e) { msg.set('err', e.message); } };
  input.addEventListener('input', run);
  root.append(field('Base64', input), field('Decoded text (UTF-8)', out), msg, h('div', { class: 'actions' }, copyButton(() => out.value), button('Download .txt', () => out.value && download(new Blob([out.value], { type: 'text/plain;charset=utf-8' }), 'decoded.txt')), button('Clear', () => { input.value = ''; run(); })));
};
