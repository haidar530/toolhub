import { h, field, selectEl, numberInput, seg } from '../ui.js';
import { imageTool, drawTo, canvasBlob, pickFormat, FORMAT_OPTIONS } from './_img.js';
import { resolveSize } from '../../engines/image-processing/geometry.js';
export function resizeTool(root, { multiple = false } = {}) {
  return imageTool(root, { compare: false,
    multiple, maxFiles: 50, zipName: 'resized-images', showSaving: false,
    setup(api) {
      let mode = 'px'; const w = numberInput('', { min: 1, max: 20000, step: 1 }), hh = numberInput('', { min: 1, max: 20000, step: 1 }), pc = numberInput(50, { min: 1, max: 1000, step: 1 });
      const lock = h('input', { type: 'checkbox', checked: true }), fmt = selectEl(FORMAT_OPTIONS, 'same'), q = h('input', { type: 'range', min: 40, max: 100, value: 90, 'aria-label': 'Quality', 'data-unit': '%' });
      w.setAttribute('aria-label', 'Width in pixels'); hh.setAttribute('aria-label', 'Height in pixels'); pc.setAttribute('aria-label', 'Percent of original size');
      const pxRow = h('div', { class: 'row' }, field('Width (px)', w), field('Height (px)', hh)), pcRow = h('div', { class: 'row', hidden: true }, field('Scale (%)', pc));
      const m = seg([['px', 'By pixels'], ['percent', 'By percent']], 'px', (v) => { mode = v; pxRow.hidden = v !== 'px'; pcRow.hidden = v === 'px'; api.rerun(); }, 'Resize mode');
      [w, hh, pc, lock, fmt, q].forEach((e) => e.addEventListener('input', api.rerun));
      return {
        nodes: [m, pxRow, pcRow, h('label', { class: 'check' }, lock, 'Keep aspect ratio'), h('div', { class: 'row' }, field('Output format', fmt), field('Quality (JPG/WebP)', q)), h('p', { class: 'hint' }, 'Leave one of width/height empty to calculate it from the aspect ratio. Making an image larger cannot add real detail.')],
        async run(ctx) {
          const s = resolveSize(ctx.width, ctx.height, { mode, width: w.value, height: hh.value, percent: Number(pc.value), lock: lock.checked });
          if (s.width * s.height > 100e6) throw new Error('That output size is too large for a browser to create. Choose smaller dimensions.');
          const f = pickFormat(fmt.value, ctx), canvas = drawTo(ctx.bitmap, s.width, s.height, { bg: f.type === 'jpg' ? '#ffffff' : null });
          const blob = await canvasBlob(canvas, f.mime, f.type === 'png' ? undefined : Number(q.value) / 100);
          return { blob, name: `${ctx.base}-${s.width}x${s.height}.${f.ext}`, width: s.width, height: s.height, note: s.width > ctx.width || s.height > ctx.height ? 'The image was enlarged, so it may look softer than the original.' : '' };
        },
      };
    },
  });
}
