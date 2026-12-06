import { h, field, statusBox } from '../ui.js';
import { rgbToHex } from '../../engines/design/color.js';
import { resultRows, swatch } from './_color.js';
export default (root) => {
  const mk = (v, l) => h('input', { type: 'number', min: 0, max: 255, step: 1, value: v, 'aria-label': l }); const r = mk(37, 'Red'), g = mk(99, 'Green'), b = mk(235, 'Blue'); const msg = statusBox(); const out = h('div');
  function run() { msg.clear(); out.replaceChildren(); try { const hex = rgbToHex(r.value === '' ? NaN : r.value, g.value === '' ? NaN : g.value, b.value === '' ? NaN : b.value); out.append(swatch(hex), h('div', { style: { height: '.75rem' } }), resultRows(hex)); } catch (e) { msg.set('err', e.message); } }
  [r, g, b].forEach((e) => e.addEventListener('input', run));
  root.append(h('div', { class: 'row' }, field('Red (0–255)', r), field('Green (0–255)', g), field('Blue (0–255)', b)), msg, out); run();
};
