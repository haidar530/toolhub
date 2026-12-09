import { h, field, selectEl } from '../ui.js';
import { colorPair } from './_color.js';
import { imageTool, makeCanvas, canvasBlob, pickFormat, FORMAT_OPTIONS } from './_img.js';
import { flatten, replaceColor, hexToRgb, guessBackground } from '../../engines/image-processing/pixels.js';
export default (root) => imageTool(root, {
  multiple: true, zipName: 'background-changed', showSaving: false,
  setup(api) {
    const mode = selectEl([['replace', 'Replace a solid background colour (photo with a plain background)'], ['fill', 'Fill transparent areas (PNG/WebP cut-out) with a colour'], ['remove', 'Make a solid background transparent']], 'replace');
    const colW = colorPair('New background colour', '#2563eb'), srcW = colorPair('Colour to replace', '#ffffff'), col = colW.input, src = srcW.input, auto = h('input', { type: 'checkbox', checked: true });
    const tol = h('input', { type: 'range', min: 0, max: 120, value: 30, 'aria-label': 'Tolerance', 'data-unit': '' }), soft = h('input', { type: 'range', min: 0, max: 60, value: 20, 'aria-label': 'Edge softness', 'data-unit': '' }), conn = h('input', { type: 'checkbox', checked: true }), fmt = selectEl(FORMAT_OPTIONS, 'same');
    const srcRow = h('div', { class: 'row' }, h('label', { class: 'check' }, auto, 'Detect the background colour automatically'), h('div', { hidden: false, id: 'src-wrap' }, field('Colour to replace (used when auto-detect is off)', srcW)), field('Tolerance', tol), field('Edge softness', soft), h('label', { class: 'check' }, conn, 'Only change areas connected to the edge (keeps colours inside the subject)'));
    const colF = field('New colour', colW);
    mode.addEventListener('input', () => { srcRow.hidden = mode.value === 'fill'; colF.hidden = mode.value === 'remove'; });
    [mode, col, src, auto, tol, soft, conn, fmt].forEach((e) => e.addEventListener('input', api.rerun));
    return {
      nodes: [h('div', { class: 'row' }, field('What to do', mode), colF, field('Output format', fmt)), srcRow, h('p', { class: 'hint' }, 'Works best on solid or near-solid backgrounds. It is a colour-matching tool, not an AI cut-out: gradients, shadows, busy backgrounds and fine hair will not be separated cleanly; raise Tolerance for gradients, or use the Image Background Remover. If nothing changes, the tool tells you why.')],
      async run(ctx) {
        const c = makeCanvas(ctx.width, ctx.height), g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(ctx.bitmap, 0, 0); const id = g.getImageData(0, 0, ctx.width, ctx.height); let note = '';
        let f = pickFormat(fmt.value, ctx);
        if (mode.value === 'fill') { if (!ctx.hasAlpha()) note = 'This image has no transparent areas, so there is nothing to fill. Choose “Replace a solid background colour” to recolour a plain background.'; flatten(id.data, hexToRgb(col.value)); if (f.type === 'jpg' || fmt.value === 'same') { /* flattened = opaque, any format ok */ } }
        else {
          const target = auto.checked ? guessBackground(id.data, ctx.width, ctx.height) : hexToRgb(src.value);
          const n = replaceColor(id.data, ctx.width, ctx.height, target, Number(tol.value), mode.value === 'remove' ? null : hexToRgb(col.value), { feather: Number(soft.value), contiguous: conn.checked });
          const frac = n / (ctx.width * ctx.height), hx = '#' + [target.r, target.g, target.b].map((x) => x.toString(16).padStart(2, '0')).join('').toUpperCase();
          note = !n ? `No pixels matched the background colour ${hx}. Raise Tolerance, turn off “Only change areas connected to the edge”, or pick the colour manually. The image was left unchanged.` : `${Math.round(frac * 100)}% of the image (colour ${hx}) was changed.${frac < 0.05 ? ' That is very little: the background may not be a solid colour. Try a higher tolerance.' : ''}`;
          if (mode.value === 'remove' && f.type === 'jpg') { f = pickFormat('png', ctx); note += ' Saved as PNG because JPG cannot be transparent.'; }
        }
        g.putImageData(id, 0, 0);
        return { blob: await canvasBlob(c, f.mime, f.type === 'png' ? undefined : 0.92), name: `${ctx.base}-bg.${f.ext}`, width: c.width, height: c.height, note };
      },
    };
  },
});
