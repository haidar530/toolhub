import { h, field, statusBox } from '../ui.js';
import { parseHex } from '../../engines/design/color.js';
import { resultRows, swatch } from './_color.js';
export default (root) => {
  const hex = h('input', { type: 'text', value: '#2563EB', autocomplete: 'off', spellcheck: false, maxLength: 9, 'aria-label': 'HEX color' }); const pick = h('input', { type: 'color', value: '#2563eb', 'aria-label': 'Choose color' }); const msg = statusBox(); const out = h('div');
  function run() { msg.clear(); out.replaceChildren(); try { parseHex(hex.value); const n = hex.value.startsWith('#') ? hex.value : '#' + hex.value; out.append(swatch(n), h('div', { style: { height: '.75rem' } }), resultRows(n)); const p = parseHex(n); pick.value = '#' + [p.r, p.g, p.b].map((x) => x.toString(16).padStart(2, '0')).join(''); } catch (e) { msg.set('err', e.message); } }
  hex.addEventListener('input', run); pick.addEventListener('input', () => { hex.value = pick.value.toUpperCase(); run(); });
  root.append(h('div', { class: 'row', style: { alignItems: 'end' } }, field('HEX code', hex, 'With or without #. 3, 6 or 8 digits (8 includes alpha).'), field('Pick a color', pick)), msg, out); run();
};
