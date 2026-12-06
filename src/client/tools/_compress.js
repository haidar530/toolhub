import { h, field, selectEl, numberInput, fmtBytes } from '../ui.js';
import { imageTool, drawTo, canvasBlob, EXT } from './_img.js';
import { searchQuality, fitInside } from '../../engines/image-processing/geometry.js';

const suffix = (mime) => EXT[mime];
/** Compress to a quality level (free) or to a size target (fixed). */
export function compressTool(root, { targetBytes = 0, label = '' } = {}) {
  return imageTool(root, {
    multiple: true, maxFiles: 30, zipName: 'compressed-images',
    setup(api) {
      const fmt = selectEl([['image/jpeg', 'JPEG (smallest for photos)'], ['image/webp', 'WebP (smaller, newer format)']], 'image/jpeg');
      const q = h('input', { type: 'range', min: 10, max: 100, value: 75, 'aria-label': 'Quality' }), qv = h('output', {}, '75%');
      const maxw = numberInput('', { min: 16, max: 20000, step: 1 }); maxw.placeholder = 'No limit'; maxw.setAttribute('aria-label', 'Maximum width in pixels');
      const bg = h('input', { type: 'color', value: '#ffffff', 'aria-label': 'Background for transparent areas' });
      q.addEventListener('input', () => { qv.textContent = `${q.value}%`; api.rerun(); });
      [fmt, maxw, bg].forEach((e) => e.addEventListener('input', api.rerun));
      const nodes = [h('div', { class: 'row' }, field('Output format', fmt), targetBytes ? null : field('Quality', h('div', { class: 'row', style: { alignItems: 'center' } }, q, qv)), targetBytes ? null : field('Max width (px, optional)', maxw), field('Background if transparent', bg, 'PNG transparency is replaced by this colour in JPEG.'))];
      if (targetBytes) nodes.unshift(h('p', {}, h('strong', {}, `Target: ${fmtBytes(targetBytes, true)} or smaller. `), 'The tool lowers quality first and only shrinks the dimensions if quality alone cannot reach the target.'));
      return {
        nodes,
        async run(ctx) {
          const mime = fmt.value; const bgc = mime === 'image/jpeg' ? bg.value : null;
          let w = ctx.width, hh = ctx.height;
          const mw = Number(maxw.value); if (!targetBytes && mw > 0 && mw < w) ({ width: w, height: hh } = fitInside(w, hh, mw, 0));
          if (!targetBytes) {
            const blob = await canvasBlob(drawTo(ctx.bitmap, w, hh, { bg: bgc }), mime, Number(q.value) / 100);
            return finish(ctx, blob, mime, w, hh, blob.size > ctx.file.size ? 'The result is larger than the original because the original was already well compressed. Lower the quality or keep the original.' : '');
          }
          let scale = 1, last;
          for (let attempt = 0; attempt < 12; attempt++) {
            const cw = Math.max(1, Math.round(ctx.width * scale)), ch = Math.max(1, Math.round(ctx.height * scale)), canvas = drawTo(ctx.bitmap, cw, ch, { bg: bgc });
            const r = await searchQuality(async (qq) => (await canvasBlob(canvas, mime, qq)).size, targetBytes);
            last = { r, cw, ch, canvas };
            if (r.ok) { const blob = await canvasBlob(canvas, mime, r.quality); return finish(ctx, blob, mime, cw, ch, scale < 1 ? `To reach the target the image was reduced to ${cw}×${ch}px (${Math.round(scale * 100)}% of its original size).` : ''); }
            scale *= 0.85; if (Math.max(ctx.width, ctx.height) * scale < 32) break;
          }
          const blob = await canvasBlob(last.canvas, mime, last.r.quality);
          throw new Error(`Could not reach ${fmtBytes(targetBytes, true)} without making the image unreadable (smallest result: ${fmtBytes(blob.size)}). Try a larger target.`);
        },
      };
    },
  });
}
function finish(ctx, blob, mime, w, hh, note) { return { blob, name: `${ctx.base}-compressed.${suffix(mime)}`, width: w, height: hh, note }; }
