import { h, field, selectEl, numberInput, button, download, dropzone, statusBox, seg, baseName } from '../ui.js';
import { decodeImage, makeCanvas, canvasBlob } from './_img.js';
import { wrapLines, fitFontSize } from '../../engines/design/layout.js';
const FONT = 'Impact, "Anton", "Arial Black", "Helvetica Neue", Arial, sans-serif';
export default (root) => {
  const msg = statusBox(); let bmp = null, name = 'meme';
  const top = h('textarea', { rows: 2, 'aria-label': 'Top text', placeholder: 'TOP TEXT' }), bottom = h('textarea', { rows: 2, 'aria-label': 'Bottom text', placeholder: 'BOTTOM TEXT' }), size = h('input', { type: 'range', min: 4, max: 20, value: 10, 'aria-label': 'Text size', 'data-unit': '% of image width' }), upper = h('input', { type: 'checkbox', checked: true }), fill = h('input', { type: 'color', value: '#ffffff', 'aria-label': 'Text colour' }), stroke = h('input', { type: 'color', value: '#000000', 'aria-label': 'Outline colour' }), sw = h('input', { type: 'range', min: 0, max: 14, value: 7, 'aria-label': 'Outline thickness', 'data-unit': 'px' }), bgc = h('input', { type: 'color', value: '#1f2937', 'aria-label': 'Blank canvas colour' });
  const cv = h('canvas', { class: 'meme-canvas', 'aria-label': 'Meme preview' }), tools = h('div', { hidden: true });
  function render(target = cv, maxW = 760) {
    if (!bmp) return null; const s = Math.min(1, maxW / bmp.width), W = Math.round(bmp.width * s), H = Math.round(bmp.height * s); target.width = W; target.height = H; const g = target.getContext('2d'); g.drawImage(bmp, 0, 0, W, H);
    const base = (W * Number(size.value)) / 100; g.textAlign = 'center'; g.lineJoin = 'round'; g.strokeStyle = stroke.value; g.fillStyle = fill.value;
    const block = (t, anchor) => {
      const txt = upper.checked ? t.toUpperCase() : t; if (!txt.trim()) return;
      const layout = (s) => { g.font = `${s}px ${FONT}`; const lines = wrapLines(txt, W * 0.94, (x) => g.measureText(x).width); return { lines, ok: lines.length * s * 1.08 <= H * 0.4 }; };
      const fs = fitFontSize(base, Math.max(8, base * 0.25), layout), { lines } = layout(fs), lh = fs * 1.08, pad = W * 0.025; g.lineWidth = (fs * Number(sw.value)) / 40;
      lines.forEach((l, i) => { const y = anchor === 'top' ? pad + fs * 0.88 + i * lh : H - pad - (lines.length - 1 - i) * lh - fs * 0.12; if (g.lineWidth > 0) g.strokeText(l, W / 2, y); g.fillText(l, W / 2, y); });
    };
    block(top.value, 'top'); block(bottom.value, 'bottom'); return target;
  }
  [top, bottom, size, upper, fill, stroke, sw].forEach((e) => e.addEventListener('input', () => render()));
  const load = (b, n) => { bmp?.close?.(); bmp = b; name = n; tools.hidden = false; render(); };
  const dz = dropzone({ accept: 'image/*', title: 'Drop your own image here or click to choose', hint: 'Use a picture you made or have the right to use', maxBytes: 40 * 1048576, onFiles: async ([f]) => { msg.clear(); try { const { bitmap } = await decodeImage(f); load(bitmap, baseName(f.name)); } catch (e) { msg.set('err', e.message); } } });
  const blank = button('Start from a blank colour instead', () => { const c = makeCanvas(900, 600), g = c.getContext('2d'); g.fillStyle = bgc.value; g.fillRect(0, 0, 900, 600); createImageBitmap(c).then((b) => load(b, 'meme')); }, 'btn-secondary');
  async function save(type) { try { const full = makeCanvas(bmp.width, bmp.height); render(full, bmp.width); const blob = await canvasBlob(full, type === 'jpg' ? 'image/jpeg' : 'image/png', 0.92); download(blob, `${name}-meme.${type}`); msg.set('ok', `Saved ${full.width}×${full.height}px at the original image size.`); } catch (e) { msg.set('err', e.message); } }
  tools.append(h('div', { class: 'cols-2' }, field('Top text', top), field('Bottom text', bottom)), h('div', { class: 'row' }, field('Text size', size), field('Text colour', fill), field('Outline colour', stroke), field('Outline thickness', sw), h('label', { class: 'check', style: { alignSelf: 'end' } }, upper, 'ALL CAPS')), h('div', { class: 'crop-wrap' }, cv), h('div', { class: 'actions' }, button('Download PNG', () => save('png'), 'btn-primary'), button('Download JPG', () => save('jpg'), 'btn-secondary')));
  root.append(dz, h('div', { class: 'actions', style: { margin: '.75rem 0' } }, blank, field('Blank colour', bgc)), msg, tools, h('p', { class: 'hint', style: { marginTop: '1rem' } }, 'No images are provided or uploaded: the meme is drawn in your browser from the picture you choose. Text uses Impact where available, with fallback fonts. Respect copyright and other people’s rights when you share memes.'));
};
