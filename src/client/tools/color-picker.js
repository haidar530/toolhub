import { h, field, statusBox, dropzone } from '../ui.js';
import { resultRows, swatch } from './_color.js';
import { rgbToHex, contrast, parseHex } from '../../engines/design/color.js';
export default (root) => {
  const pick = h('input', { type: 'color', value: '#2563eb', 'aria-label': 'Color', style: { width: '120px', height: '70px' } }); const out = h('div'); const msg = statusBox();
  const show = (hex) => { out.replaceChildren(swatch(hex, 80), h('div', { style: { height: '.75rem' } }), resultRows(hex), h('p', { class: 'hint', style: { marginTop: '.75rem' } }, `Contrast with white: ${contrast(parseHex(hex), { r: 255, g: 255, b: 255 }).toFixed(2)}:1 · with black: ${contrast(parseHex(hex), { r: 0, g: 0, b: 0 }).toFixed(2)}:1 (WCAG AA needs 4.5:1 for normal text).`)); };
  pick.addEventListener('input', () => show(pick.value.toUpperCase()));
  const canvas = h('canvas', { style: { maxWidth: '100%', cursor: 'crosshair', display: 'none', borderRadius: '12px', border: '1px solid var(--border)' }, 'aria-label': 'Image: click to pick a color' });
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  canvas.addEventListener('click', (e) => { const r = canvas.getBoundingClientRect(); const x = Math.floor(((e.clientX - r.left) / r.width) * canvas.width), y = Math.floor(((e.clientY - r.top) / r.height) * canvas.height); const [R, G, B, A] = ctx.getImageData(x, y, 1, 1).data; if (A < 10) return msg.set('warn', 'That pixel is transparent.'); msg.clear(); const hex = rgbToHex(R, G, B); pick.value = hex.toLowerCase(); show(hex); });
  const dz = dropzone({ accept: 'image/*', title: 'Sample a color from an image (optional)', hint: 'Choose an image, then click on it', maxBytes: 25 * 1048576, onFiles: async ([f]) => { try { const bmp = await createImageBitmap(f); const s = Math.min(1, 1200 / bmp.width); canvas.width = Math.round(bmp.width * s); canvas.height = Math.round(bmp.height * s); ctx.drawImage(bmp, 0, 0, canvas.width, canvas.height); bmp.close?.(); canvas.style.display = 'block'; msg.clear(); } catch { msg.set('err', 'That file could not be read as an image.'); } } });
  const eye = 'EyeDropper' in window ? h('button', { type: 'button', class: 'btn btn-secondary', onclick: async () => { try { const r = await new EyeDropper().open(); pick.value = r.sRGBHex; show(r.sRGBHex.toUpperCase()); } catch {} } }, 'Pick from screen') : null;
  root.append(h('div', { class: 'row', style: { alignItems: 'center' } }, field('Choose a color', pick), eye || ''), msg, out, h('h2', { style: { fontSize: '1.05rem', marginTop: '1.5rem' } }, 'Pick from an image'), dz, canvas); show('#2563EB');
};
