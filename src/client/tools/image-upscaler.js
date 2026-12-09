import { h, field, selectEl } from '../ui.js';
import { imageTool, makeCanvas, canvasBlob, pickFormat, FORMAT_OPTIONS } from './_img.js';
import { unsharp } from '../../engines/image-processing/pixels.js';
export default (root) => imageTool(root, {
  zipName: 'upscaled', showSaving: false,
  setup(api) {
    const scale = selectEl([['2', '2× (double)'], ['3', '3×'], ['4', '4×']], '2'), sharp = h('input', { type: 'range', min: 0, max: 100, value: 40, 'aria-label': 'Sharpening', 'data-unit': '%' }), fmt = selectEl(FORMAT_OPTIONS, 'same');
    [scale, sharp, fmt].forEach((e) => e.addEventListener('input', api.rerun));
    return {
      nodes: [h('div', { class: 'status warn' }, h('span', {}, h('strong', {}, 'How this works: '), 'the image is enlarged with high-quality interpolation and optional sharpening. It does not use AI, so it cannot recover detail that is not in the original. Expect a larger, smoother image rather than a restored one.')), h('div', { class: 'row' }, field('Enlarge by', scale), field('Sharpening', sharp), field('Output format', fmt))],
      async run(ctx) {
        const k = Number(scale.value), W = ctx.width * k, H = ctx.height * k; if (W * H > 64e6) throw new Error(`The result would be ${W}×${H}px (${Math.round((W * H) / 1e6)} megapixels), which is too large for a browser. Use a smaller image or a smaller factor.`);
        // step-wise doubling gives smoother results than one big jump
        let cur = ctx.bitmap, cw = ctx.width, ch = ctx.height, canvas;
        while (cw < W || ch < H) { const nw = Math.min(W, cw * 2), nh = Math.min(H, ch * 2); canvas = makeCanvas(nw, nh); const g = canvas.getContext('2d'); g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high'; g.drawImage(cur, 0, 0, nw, nh); cur = canvas; cw = nw; ch = nh; }
        const amt = Number(sharp.value) / 100;
        if (amt > 0) { const g = canvas.getContext('2d', { willReadFrequently: true }), id = g.getImageData(0, 0, W, H); unsharp(id.data, W, H, Math.max(1, k - 1), amt * 1.2); g.putImageData(id, 0, 0); }
        const f = pickFormat(fmt.value, ctx);
        if (f.type === 'jpg') { const c2 = makeCanvas(W, H), g2 = c2.getContext('2d'); g2.fillStyle = '#fff'; g2.fillRect(0, 0, W, H); g2.drawImage(canvas, 0, 0); canvas = c2; }
        return { blob: await canvasBlob(canvas, f.mime, f.type === 'png' ? undefined : 0.93), name: `${ctx.base}-${k}x.${f.ext}`, width: W, height: H };
      },
    };
  },
});
