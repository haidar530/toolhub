import { h, copyButton } from '../ui.js';
import { rgbToHex, rgbToHsl, parseHex } from '../../engines/design/color.js';
export const formats = (hex) => { const { r, g, b, a } = parseHex(hex); const hsl = rgbToHsl(r, g, b); const H = '#' + [r, g, b].map((x) => x.toString(16).padStart(2, '0')).join('').toUpperCase(); return [['HEX', H], ['RGB', a < 1 ? `rgba(${r}, ${g}, ${b}, ${a})` : `rgb(${r}, ${g}, ${b})`], ['HSL', `hsl(${hsl.h}, ${hsl.s}%, ${hsl.l}%)`], ['CSS (comma-free)', `rgb(${r} ${g} ${b})`]]; };
export function resultRows(hex) { return h('div', { class: 'grid', style: { gap: '.5rem' } }, formats(hex).map(([k, v]) => h('div', { class: 'card', style: { padding: '.6rem .9rem', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '1rem' } }, h('div', {}, h('div', { class: 'hint' }, k), h('code', { style: { fontSize: '1rem' } }, v)), copyButton(() => v)))); }
export const swatch = (hex, size = 120) => h('div', { style: { height: size + 'px', borderRadius: '14px', background: hex, border: '1px solid var(--border)' }, role: 'img', 'aria-label': `Color ${hex}` });

/** Colour picker + editable HEX box kept in sync. Returns a wrapper element; `.input` is the native colour input
 *  (listen to its 'input' event, read/write `.value` as #rrggbb). Typing an invalid HEX shows a message and leaves the colour unchanged. */
export function colorPair(label, value = '#ffffff') {
  const picker = h('input', { type: 'color', value, 'aria-label': `${label} (colour picker)` });
  const hex = h('input', { type: 'text', class: 'mono hex-box', value: value.toUpperCase(), maxlength: 7, spellcheck: 'false', autocomplete: 'off', 'aria-label': `${label} (HEX code)`, placeholder: '#RRGGBB' });
  const msg = h('span', { class: 'slider-msg', role: 'status', hidden: true }, 'Enter a HEX colour such as #1A2B3C.');
  const norm = (t) => { let s = t.trim().replace(/^#/, ''); if (/^[0-9a-f]{3}$/i.test(s)) s = s.split('').map((c) => c + c).join(''); return /^[0-9a-f]{6}$/i.test(s) ? '#' + s.toLowerCase() : null; };
  picker.addEventListener('input', () => { hex.value = picker.value.toUpperCase(); hex.removeAttribute('aria-invalid'); msg.hidden = true; });
  hex.addEventListener('input', () => { const v = norm(hex.value); if (!v) { hex.setAttribute('aria-invalid', 'true'); msg.hidden = false; return; } hex.removeAttribute('aria-invalid'); msg.hidden = true; if (v !== picker.value) { picker.value = v; picker.dispatchEvent(new Event('input', { bubbles: true })); hex.value = hex.value; } });
  hex.addEventListener('change', () => { hex.value = picker.value.toUpperCase(); hex.removeAttribute('aria-invalid'); msg.hidden = true; });
  const wrap = h('div', { class: 'colorpair' }, h('div', { class: 'colorpair-line' }, picker, hex), msg);
  wrap.input = picker; return wrap;
}
