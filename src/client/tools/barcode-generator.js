import { validateBarcode } from '../../engines/utility/barcode.js';
import { h, button, field, selectEl, statusBox, download } from '../ui.js';
const FORMATS = [['CODE128', 'Code 128 (any text)', 'HELLO-123'], ['CODE39', 'Code 39', 'CODE39'], ['EAN13', 'EAN-13 (12 or 13 digits)', '5901234123457'], ['EAN8', 'EAN-8 (7 or 8 digits)', '96385074'], ['UPC', 'UPC-A (11 or 12 digits)', '123456789012'], ['ITF14', 'ITF-14 (13 or 14 digits)', '12345678901231'], ['codabar', 'Codabar', 'A12345B']];
export default async (root) => {
  const JsBarcode = (await import('jsbarcode')).default;
  const fmt = selectEl(FORMATS.map(([v, l]) => [v, l]), 'CODE128'); const val = h('input', { type: 'text', value: 'HELLO-123', autocomplete: 'off', spellcheck: false }); const showText = h('input', { type: 'checkbox', checked: true }); const width = h('input', { type: 'range', min: 1, max: 5, step: 1, value: 2, 'aria-label': 'Bar width', 'data-unit': 'px' }); const height = h('input', { type: 'range', min: 40, max: 200, step: 10, value: 100, 'aria-label': 'Barcode height', 'data-unit': 'px' });
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); const msg = statusBox(); const box = h('div', { class: 'preview', style: { padding: '1rem', background: '#fff', overflowX: 'auto' } }, svg); let ok = false;
  fmt.addEventListener('change', () => { val.value = FORMATS.find((f) => f[0] === fmt.value)[2]; render(); });
  function render() {
    msg.clear(); ok = false; svg.replaceChildren(); const chk = validateBarcode(fmt.value, val.value);
    if (!chk.ok) { msg.set('err', chk.message); return; }
    try { JsBarcode(svg, chk.normalized, { format: fmt.value, displayValue: showText.checked, width: Number(width.value), height: Number(height.value), margin: 10, background: '#ffffff', lineColor: '#000000', valid: (v) => { ok = v; } }); if (!ok) throw new Error('invalid'); if (chk.note) msg.set('ok', `${chk.note} Encoded value: ${chk.normalized}`); }
    catch { ok = false; svg.replaceChildren(); msg.set('err', `“${val.value}” cannot be encoded as ${fmt.value}. Check the allowed characters and length for this format.`); }
  }
  [val, showText, width, height].forEach((e) => e.addEventListener('input', render));
  const dlSvg = () => { if (!ok) return; const s = new XMLSerializer().serializeToString(svg); download(new Blob([s], { type: 'image/svg+xml' }), 'barcode.svg'); };
  const dlPng = () => { if (!ok) return; const s = new XMLSerializer().serializeToString(svg); const url = URL.createObjectURL(new Blob([s], { type: 'image/svg+xml' })); const img = new Image(); img.onload = () => { const sc = 2; const c = document.createElement('canvas'); c.width = img.width * sc; c.height = img.height * sc; const ctx = c.getContext('2d'); ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, c.width, c.height); ctx.drawImage(img, 0, 0, c.width, c.height); URL.revokeObjectURL(url); c.toBlob((b) => download(b, 'barcode.png')); }; img.src = url; };
  root.append(h('div', { class: 'cols-2' }, h('div', {}, field('Barcode type', fmt), field('Value', val, 'EAN and UPC check digits are calculated automatically when you enter one digit fewer than the full length.'), h('div', { class: 'row' }, field('Bar width', width), field('Height', height)), h('label', { class: 'check' }, showText, 'Show text below barcode')), h('div', {}, box, msg, h('div', { class: 'actions' }, button('Download PNG', dlPng, 'btn-primary'), button('Download SVG', dlSvg)))), h('p', { class: 'hint' }, 'Retail barcodes (EAN/UPC) must use numbers assigned by GS1 to be valid in stores. This tool only draws the symbol.')); render();
};
