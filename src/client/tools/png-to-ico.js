import { h, field, selectEl } from '../ui.js';
import { imageTool, makeCanvas, canvasBlob } from './_img.js';
import { buildIco } from '../../engines/image-processing/ico.js';
const SIZES = [16, 24, 32, 48, 64, 128, 256];
export default (root) => imageTool(root, { compare: false,
  accept: 'image/png,.png,image/*', title: 'Drop a PNG here or click to choose', hint: 'Square images work best · PNG, JPG or WebP also accepted', zipName: 'icons', showSaving: false,
  setup(api) {
    const boxes = SIZES.map((s) => { const c = h('input', { type: 'checkbox', checked: [16, 32, 48, 256].includes(s) }); c.addEventListener('input', api.rerun); return [s, c]; });
    const fit = selectEl([['contain', 'Fit inside (keep whole image, transparent padding)'], ['cover', 'Crop to fill the square']], 'contain'); fit.addEventListener('input', api.rerun);
    return {
      nodes: [h('fieldset', {}, h('legend', {}, 'Icon sizes (px) to include'), h('div', { class: 'row' }, boxes.map(([s, c]) => h('label', { class: 'check' }, c, `${s}×${s}`)))), field('Non-square images', fit), h('p', { class: 'hint' }, 'The .ico file stores each size as an embedded PNG, which all current browsers and Windows versions support. For favicons, 16, 32 and 48 are the most common sizes.')],
      preview: false,
      async run(ctx) {
        const sizes = boxes.filter(([, c]) => c.checked).map(([s]) => s); if (!sizes.length) throw new Error('Select at least one icon size.');
        const images = []; for (const s of sizes) {
          const c = makeCanvas(s, s), g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; const k = fit.value === 'cover' ? Math.max(s / ctx.width, s / ctx.height) : Math.min(s / ctx.width, s / ctx.height), dw = ctx.width * k, dh = ctx.height * k; g.drawImage(ctx.bitmap, (s - dw) / 2, (s - dh) / 2, dw, dh);
          images.push({ size: s, bytes: new Uint8Array(await (await canvasBlob(c, 'image/png')).arrayBuffer()) });
        }
        const blob = new Blob([buildIco(images)], { type: 'image/x-icon' });
        const big = images.reduce((a, b) => (b.size > a.size ? b : a)); return { blob, name: `${ctx.base}.ico`, preview: false, previewBlob: new Blob([big.bytes], { type: 'image/png' }), note: `Contains ${sizes.map((s) => `${s}×${s}`).join(', ')}. The preview shows the largest size.${ctx.width !== ctx.height ? ' The source is not square.' : ''}` };
      },
    };
  },
});
