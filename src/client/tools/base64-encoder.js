import { h, button, copyButton, download, field, statusBox } from '../ui.js';
import { encode } from '../../engines/developer/base64.js';
export default (root) => {
  const input = h('textarea', { style: { minHeight: '180px' }, 'aria-label': 'Text to encode', placeholder: 'Type or paste text (Unicode and emoji are supported)…' }); const out = h('textarea', { class: 'mono', readOnly: true, style: { minHeight: '180px' }, 'aria-label': 'Base64 output' });
  const url = h('input', { type: 'checkbox' }), pad = h('input', { type: 'checkbox', checked: true }); const msg = statusBox();
  const run = () => { msg.clear(); try { out.value = input.value ? encode(input.value, { urlSafe: url.checked, padding: pad.checked }) : ''; } catch (e) { msg.set('err', e.message); } };
  [input, url, pad].forEach((e) => e.addEventListener('input', run));
  root.append(field('Text', input), h('div', { class: 'row' }, h('label', { class: 'check' }, url, 'URL-safe alphabet (- and _)'), h('label', { class: 'check' }, pad, 'Include = padding')), field('Base64', out), msg, h('div', { class: 'actions' }, copyButton(() => out.value), button('Download .txt', () => out.value && download(new Blob([out.value], { type: 'text/plain' }), 'encoded.txt')), button('Clear', () => { input.value = ''; run(); })));
};
