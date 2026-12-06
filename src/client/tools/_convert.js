import { h, field } from '../ui.js';
import { imageTool, drawTo, canvasBlob, EXT, MIME } from './_img.js';
/** Format converter. to: 'jpg' | 'png' | 'webp' */
export function convertTool(root, { to, from = [] }) {
  const mime = MIME[to], lossy = to !== 'png';
  return imageTool(root, {
    multiple: true, maxFiles: 50, zipName: `converted-to-${to}`, showSaving: false,
    accept: from.length ? from.map((f) => `.${f}`).join(',') + ',image/*' : 'image/*',
    setup(api) {
      const q = h('input', { type: 'range', min: 40, max: 100, value: 90, 'aria-label': 'Quality' }), qv = h('output', {}, '90%');
      const bg = h('input', { type: 'color', value: '#ffffff', 'aria-label': 'Background colour' });
      q.addEventListener('input', () => { qv.textContent = `${q.value}%`; api.rerun(); }); bg.addEventListener('input', api.rerun);
      const nodes = [h('div', { class: 'row' }, lossy ? field('Quality', h('div', { class: 'row', style: { alignItems: 'center' } }, q, qv)) : null, to === 'jpg' ? field('Background for transparent areas', bg, 'JPG cannot store transparency, so transparent pixels are filled with this colour.') : null)];
      if (!lossy) nodes.unshift(h('p', { class: 'hint' }, 'PNG is lossless: the pixels are kept exactly, so the file can be larger than a JPG or WebP.'));
      return {
        nodes,
        async run(ctx) {
          const needBg = to === 'jpg'; const alpha = needBg && ctx.hasAlpha();
          const blob = await canvasBlob(drawTo(ctx.bitmap, ctx.width, ctx.height, { bg: needBg ? bg.value : null, smooth: false }), mime, lossy ? Number(q.value) / 100 : undefined);
          return { blob, name: `${ctx.base}.${EXT[mime]}`, width: ctx.width, height: ctx.height, note: alpha ? `Transparent areas were filled with ${bg.value.toUpperCase()}.` : (ctx.kind === 'gif' ? 'Animated GIFs are converted using their first frame only.' : '') };
        },
      };
    },
  });
}
