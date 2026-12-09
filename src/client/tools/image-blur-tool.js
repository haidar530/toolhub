import { h, field, selectEl, numberInput } from '../ui.js';
import { imageTool, makeCanvas, canvasBlob, pickFormat, FORMAT_OPTIONS } from './_img.js';
import { boxBlur, pixelate } from '../../engines/image-processing/pixels.js';
import { regionPicker } from './_region.js';
import { clampRect } from '../../engines/image-processing/geometry.js';
export default (root) => imageTool(root, {
  multiple: true, zipName: 'blurred-images', showSaving: false,
  setup(api) {
    const mode = selectEl([['blur', 'Blur'], ['pixelate', 'Pixelate (mosaic)']], 'blur'), area = selectEl([['all', 'Whole image'], ['region', 'Only a region']], 'all');
    const amt = h('input', { type: 'range', min: 1, max: 60, value: 12, 'aria-label': 'Strength', 'data-unit': '', 'data-label': 'Strength (1 = subtle, 60 = very strong)' });
    const rx = numberInput(25, { min: 0, max: 100 }), ry = numberInput(25, { min: 0, max: 100 }), rw = numberInput(50, { min: 1, max: 100 }), rh = numberInput(30, { min: 1, max: 100 });
    rx.setAttribute('aria-label', 'Region left in percent'); ry.setAttribute('aria-label', 'Region top in percent'); rw.setAttribute('aria-label', 'Region width in percent'); rh.setAttribute('aria-label', 'Region height in percent');
    const reg = h('div', { class: 'row', hidden: true }, field('Left (%)', rx), field('Top (%)', ry), field('Width (%)', rw), field('Height (%)', rh)), fmt = selectEl(FORMAT_OPTIONS, 'same');
    const pick = regionPicker({ label: 'Area to blur', init: { x: 25, y: 25, w: 50, h: 30 }, onChange: (r) => { rx.value = Math.round(r.x); ry.value = Math.round(r.y); rw.value = Math.round(r.w); rh.value = Math.round(r.h); api.rerun(); } });
    const pickHint = h('p', { class: 'hint', hidden: true }, 'Drag the box on the image to choose what to blur. The same area (as a percentage of each image) is used for every image you added. The exact numbers are below if you prefer typing.');
    const syncArea = () => { const reg_ = area.value === 'region'; reg.hidden = !reg_; pick.show(reg_); pickHint.hidden = !reg_; };
    area.addEventListener('input', syncArea);
    [rx, ry, rw, rh].forEach((e) => e.addEventListener('input', () => pick.set({ x: Number(rx.value) || 0, y: Number(ry.value) || 0, w: Number(rw.value) || 1, h: Number(rh.value) || 1 })));
    [mode, area, amt, rx, ry, rw, rh, fmt].forEach((e) => e.addEventListener('input', api.rerun));
    return {
      nodes: [h('div', { class: 'row' }, field('Effect', mode), field('Area', area), field('Strength', amt), field('Output format', fmt)), pickHint, pick.el, reg, h('p', { class: 'hint' }, 'Privacy note: a light blur does not securely hide faces, plates or text, because it can sometimes be partly reversed. For sensitive details use a strong setting or large-block pixelation and check the result at full size. Always check the downloaded file, not only the preview.')],
      onLoad: (items) => { if (items[0]) pick.setBitmap(items[0].bitmap); if (area.value === 'region') pick.show(true); },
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
