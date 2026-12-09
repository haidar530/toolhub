import { h, field, statusBox } from '../ui.js';
import { rgbToHex } from '../../engines/design/color.js';
import { resultRows, swatch, colorPair } from './_color.js';
export default (root) => {
  const mk = (v, l) => h('input', { type: 'number', min: 0, max: 255, step: 1, value: v, 'aria-label': l }); const r = mk(37, 'Red'), g = mk(99, 'Green'), b = mk(235, 'Blue'); const msg = statusBox(), out = h('div'), pair = colorPair('Colour', '#2563eb'), pick = pair.input;
  function run() { msg.clear(); out.replaceChildren(); try { const hex = rgbToHex(r.value === '' ? NaN : r.value, g.value === '' ? NaN : g.value, b.value === '' ? NaN : b.value); if (pick.value !== hex.toLowerCase()) { pick.value = hex.toLowerCase(); pick.dispatchEvent(new Event('colorsync')); pair.querySelector('.hex-box').value = hex.toUpperCase(); } out.append(swatch(hex), h('div', { style: { height: '.75rem' } }), resultRows(hex)); } catch (e) { msg.set('err', e.message); } }
  [r, g, b].forEach((e) => e.addEventListener('input', run));
  pick.addEventListener('input', () => { const v = parseInt(pick.value.slice(1), 16); r.value = v >> 16; g.value = (v >> 8) & 255; b.value = v & 255; run(); });
  root.append(h('div', { class: 'row' }, field('Red (0–255)', r), field('Green (0–255)', g), field('Blue (0–255)', b), field('Or pick / type a HEX colour', pair)), msg, out); run();
};
