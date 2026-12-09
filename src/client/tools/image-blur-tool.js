import { h, field, selectEl, numberInput } from '../ui.js';
import { imageTool, makeCanvas, canvasBlob, pickFormat, FORMAT_OPTIONS } from './_img.js';
import { boxBlur, pixelate } from '../../engines/image-processing/pixels.js';
import { clampRect } from '../../engines/image-processing/geometry.js';
export default (root) => imageTool(root, {
  multiple: true, zipName: 'blurred-images', showSaving: false,
  setup(api) {
    const mode = selectEl([['blur', 'Blur'], ['pixelate', 'Pixelate (mosaic)']], 'blur'), area = selectEl([['all', 'Whole image'], ['region', 'Only a region']], 'all');
    const amt = h('input', { type: 'range', min: 1, max: 60, value: 12, 'aria-label': 'Strength', 'data-unit': '' });
    const rx = numberInput(25, { min: 0, max: 100 }), ry = numberInput(25, { min: 0, max: 100 }), rw = numberInput(50, { min: 1, max: 100 }), rh = numberInput(30, { min: 1, max: 100 });
    rx.setAttribute('aria-label', 'Region left in percent'); ry.setAttribute('aria-label', 'Region top in percent'); rw.setAttribute('aria-label', 'Region width in percent'); rh.setAttribute('aria-label', 'Region height in percent');
    const reg = h('div', { class: 'row', hidden: true }, field('Left (%)', rx), field('Top (%)', ry), field('Width (%)', rw), field('Height (%)', rh)), fmt = selectEl(FORMAT_OPTIONS, 'same');
    area.addEventListener('input', () => { reg.hidden = area.value !== 'region'; });
    [mode, area, amt, rx, ry, rw, rh, fmt].forEach((e) => e.addEventListener('input', api.rerun));
    return {
      nodes: [h('div', { class: 'row' }, field('Effect', mode), field('Area', area), field('Strength', amt), field('Output format', fmt)), reg, h('p', { class: 'hint' }, 'To hide sensitive details (faces, plates, text) use a strong setting, and check the result at full size. Light blur may be reversible; pixelation with large blocks is harder to undo.')],
      async run(ctx) {
        const c = makeCanvas(ctx.width, ctx.height), g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(ctx.bitmap, 0, 0);
        const rect = area.value === 'all' ? { x: 0, y: 0, width: ctx.width, height: ctx.height } : clampRect({ x: ctx.width * rx.value / 100, y: ctx.height * ry.value / 100, width: ctx.width * rw.value / 100, height: ctx.height * rh.value / 100 }, ctx.width, ctx.height);
        const id = g.getImageData(0, 0, ctx.width, ctx.height), s = Number(amt.value), scale = Math.max(ctx.width, ctx.height) / 1000;
        if (mode.value === 'blur') boxBlur(id.data, ctx.width, ctx.height, Math.max(1, s * scale), { rect }); else pixelate(id.data, ctx.width, ctx.height, Math.max(2, s * scale * 1.2), rect);
        g.putImageData(id, 0, 0); const f = pickFormat(fmt.value, ctx);
        if (f.type === 'jpg') { const c2 = makeCanvas(c.width, c.height), g2 = c2.getContext('2d'); g2.fillStyle = '#fff'; g2.fillRect(0, 0, c.width, c.height); g2.drawImage(c, 0, 0); return { blob: await canvasBlob(c2, f.mime, 0.92), name: `${ctx.base}-${mode.value}.${f.ext}`, width: c.width, height: c.height }; }
        return { blob: await canvasBlob(c, f.mime, f.type === 'png' ? undefined : 0.92), name: `${ctx.base}-${mode.value}.${f.ext}`, width: c.width, height: c.height };
      },
    };
  },
});
