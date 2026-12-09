import { h, field, selectEl, numberInput, fmtBytes } from '../ui.js';
import { imageTool, drawTo, canvasBlob, EXT } from './_img.js';
import { searchQuality, fitInside } from '../../engines/image-processing/geometry.js';

const suffix = (mime) => EXT[mime];
/** Compress to a quality level (free) or to a size target (fixed). */
export function compressTool(root, { targetBytes = 0, label = '' } = {}) {
  return imageTool(root, { slide: false,
    multiple: true, maxFiles: 30, zipName: 'compressed-images',
    setup(api) {
      const fmt = selectEl([['image/jpeg', 'JPEG (smallest for photos)'], ['image/webp', 'WebP (smaller, newer format)']], 'image/jpeg');
      const q = h('input', { type: 'range', min: 10, max: 100, value: 75, 'aria-label': 'Quality', 'data-unit': '%' });
      const maxw = numberInput('', { min: 16, max: 20000, step: 1 }); maxw.placeholder = 'No limit'; maxw.setAttribute('aria-label', 'Maximum width in pixels');
      const bg = h('input', { type: 'color', value: '#ffffff', 'aria-label': 'Background for transparent areas' });
      q.addEventListener('input', () => { api.rerun(); });
      [fmt, maxw, bg].forEach((e) => e.addEventListener('input', api.rerun));
      const nodes = [h('div', { class: 'row' }, field('Output format', fmt), targetBytes ? null : field('Quality', q), targetBytes ? null : field('Max width (px, optional)', maxw), field('Background if transparent', bg, 'PNG transparency is replaced by this colour in JPEG.'))];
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
            if (r.ok) { const blob = await canvasBlob(canvas, mime, r.quality); if (blob.size > targetBytes) { scale *= 0.9; continue; } return finish(ctx, blob, mime, cw, ch, `Reached ${fmtBytes(blob.size)} (limit ${fmtBytes(targetBytes, true)}) at ${Math.round(r.quality * 100)}% quality.` + (scale < 1 ? ` Quality alone was not enough, so the image was also resized from ${ctx.width}×${ctx.height}px to ${cw}×${ch}px (${Math.round(scale * 100)}% of its original size).` : ' Dimensions unchanged.') + (ctx.file.size <= targetBytes ? ' The original was already under the limit.' : '')); }
            scale *= 0.85; if (Math.max(ctx.width, ctx.height) * scale < 32) break;
          }
          const blob = await canvasBlob(last.canvas, mime, last.r.quality);
          throw new Error(`Could not get this image under ${fmtBytes(targetBytes, true)} without making it unreadable (the smallest attempt was ${fmtBytes(blob.size)} at ${last.cw}×${last.ch}px, so no file was produced). Detailed or noisy photos need more bytes: try the 50 KB or 100 KB tool, or crop the image first.`);
        },
      };
    },
  });
}
function finish(ctx, blob, mime, w, hh, note) { return { blob, name: `${ctx.base}-compressed.${suffix(mime)}`, width: w, height: hh, note }; }
