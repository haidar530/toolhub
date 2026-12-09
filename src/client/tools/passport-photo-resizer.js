import { h, field, selectEl, numberInput, fmtBytes } from '../ui.js';
import { imageTool, drawTo, canvasBlob } from './_img.js';
import { setJpegDpi } from '../../engines/image-processing/meta.js';
import { PHOTO_PRESETS, mmToPx, centeredCrop, searchQuality } from '../../engines/image-processing/geometry.js';
export default (root) => imageTool(root, {
  showSaving: false,
  setup(api) {
    const preset = selectEl([...Object.entries(PHOTO_PRESETS).map(([k, p]) => [k, p.label]), ['custom', 'Custom size (mm)']], 'us-passport');
    const cw = numberInput(35, { min: 10, max: 200 }), ch = numberInput(45, { min: 10, max: 200 }); cw.setAttribute('aria-label', 'Custom width in millimetres'); ch.setAttribute('aria-label', 'Custom height in millimetres');
    const dpi = selectEl([['300', '300 DPI (print / most portals)'], ['600', '600 DPI'], ['200', '200 DPI'], ['150', '150 DPI']], '300');
    const bg = h('input', { type: 'color', value: '#ffffff', 'aria-label': 'Background colour' });
    const shift = h('input', { type: 'range', min: -50, max: 50, value: 0, 'aria-label': 'Move crop up or down', 'data-unit': '%' });
    const zoom = h('input', { type: 'range', min: 100, max: 250, value: 100, 'aria-label': 'Zoom', 'data-unit': '%' });
    const limit = numberInput('', { min: 5, max: 5000, step: 1 }); limit.placeholder = 'No limit'; limit.setAttribute('aria-label', 'Maximum file size in KB');
    const custom = h('div', { class: 'row', hidden: true }, field('Width (mm)', cw), field('Height (mm)', ch));
    preset.addEventListener('input', () => { custom.hidden = preset.value !== 'custom'; });
    [preset, cw, ch, dpi, bg, shift, zoom, limit].forEach((e) => e.addEventListener('input', api.rerun));
    return {
      nodes: [h('div', { class: 'row' }, field('Photo size', preset), field('Resolution (DPI = pixels per inch when printed)', dpi), field('Background', bg)), custom, h('div', { class: 'row' }, field('Zoom', zoom), field('Vertical position', shift), field('Max file size (KB, optional)', limit)),
        h('p', { class: 'hint' }, 'The photo is cropped from the centre to the chosen proportions and saved as JPG. This tool resizes only: it does not check face position, lighting or background rules. Always compare with the official requirements of the authority asking for the photo.')],
      async run(ctx) {
        const [mw, mh] = preset.value === 'custom' ? [Number(cw.value), Number(ch.value)] : PHOTO_PRESETS[preset.value].mm;
        if (!(mw >= 10 && mh >= 10)) throw new Error('Enter a width and height of at least 10 mm.');
        const d = Number(dpi.value), W = mmToPx(mw, d), H = mmToPx(mh, d); if (W * H > 60e6) throw new Error('That size at this resolution is too large; lower the DPI.');
        const z = Number(zoom.value) / 100, base = centeredCrop(ctx.width, ctx.height, W / H), sw = Math.round(base.width / z), sh = Math.round(base.height / z);
        const sx = Math.round(base.x + (base.width - sw) / 2), maxShift = ctx.height - sh - 0; let sy = Math.round(base.y + (base.height - sh) / 2 + (Number(shift.value) / 100) * (ctx.height - sh));
        sy = Math.min(Math.max(0, sy), Math.max(0, ctx.height - sh));
        const canvas = drawTo(ctx.bitmap, W, H, { bg: bg.value, sx: Math.max(0, sx), sy, sw: Math.min(sw, ctx.width), sh: Math.min(sh, ctx.height) });
        const cap = Number(limit.value) * 1024; let blob, note = `${mw}×${mh} mm at ${d} DPI = ${W}×${H}px.`;
        if (cap > 0) { const r = await searchQuality(async (q) => (await canvasBlob(canvas, 'image/jpeg', q)).size, cap); blob = await canvasBlob(canvas, 'image/jpeg', r.quality); if (!r.ok || blob.size > cap) throw new Error(`Could not get under ${fmtBytes(cap)} (smallest result ${fmtBytes(blob.size)} at ${W}×${H}px). Lower the resolution (DPI) or raise the limit; no file was produced.`); note += ` File size ${fmtBytes(blob.size)} (limit ${fmtBytes(cap)}).`; }
        else blob = await canvasBlob(canvas, 'image/jpeg', 0.95);
        try { blob = new Blob([setJpegDpi(new Uint8Array(await blob.arrayBuffer()), d)], { type: 'image/jpeg' }); note += ` The ${d} DPI value is stored in the file so print software reads ${mw}×${mh} mm.`; } catch { note += ' (DPI could not be stored in the file header.)'; }
        note += ' Pixel size, not DPI, is what online upload portals usually check.';
        return { blob, name: `${ctx.base}-${mw}x${mh}mm.jpg`, width: W, height: H, note };
      },
    };
  },
});
