import { h, field, selectEl, numberInput, button } from '../ui.js';
import { imageTool, makeCanvas, canvasBlob, pickFormat, FORMAT_OPTIONS } from './_img.js';
import { flatten, replaceColor, hexToRgb, guessBackground } from '../../engines/image-processing/pixels.js';
export default (root) => imageTool(root, {
  multiple: true, zipName: 'background-changed', showSaving: false,
  setup(api) {
    const mode = selectEl([['fill', 'Fill transparent areas with a colour'], ['replace', 'Replace a solid background colour'], ['remove', 'Make a solid background transparent']], 'fill');
    const col = h('input', { type: 'color', value: '#ffffff', 'aria-label': 'New background colour' }), src = h('input', { type: 'color', value: '#ffffff', 'aria-label': 'Colour to replace' }), auto = h('input', { type: 'checkbox', checked: true });
    const tol = h('input', { type: 'range', min: 0, max: 120, value: 30, 'aria-label': 'Tolerance', 'data-unit': '' }), soft = h('input', { type: 'range', min: 0, max: 60, value: 20, 'aria-label': 'Edge softness', 'data-unit': '' }), conn = h('input', { type: 'checkbox', checked: true }), fmt = selectEl(FORMAT_OPTIONS, 'same');
    const srcRow = h('div', { class: 'row', hidden: true }, h('label', { class: 'check' }, auto, 'Detect the background colour automatically'), field('Colour to replace', src), field('Tolerance', tol), field('Edge softness', soft), h('label', { class: 'check' }, conn, 'Only change areas connected to the edge'));
    const colF = field('New colour', col);
    mode.addEventListener('input', () => { srcRow.hidden = mode.value === 'fill'; colF.hidden = mode.value === 'remove'; });
    [mode, col, src, auto, tol, soft, conn, fmt].forEach((e) => e.addEventListener('input', api.rerun));
    return {
      nodes: [h('div', { class: 'row' }, field('What to do', mode), colF, field('Output format', fmt)), srcRow, h('p', { class: 'hint' }, 'This works on solid or near-solid backgrounds. It is not an AI cut-out: complex backgrounds, gradients and hair are not separated. Use the Image Background Remover for those.')],
      async run(ctx) {
        const c = makeCanvas(ctx.width, ctx.height), g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(ctx.bitmap, 0, 0); const id = g.getImageData(0, 0, ctx.width, ctx.height); let note = '';
        let f = pickFormat(fmt.value, ctx);
        if (mode.value === 'fill') { if (!ctx.hasAlpha()) note = 'This image has no transparent areas, so nothing was changed.'; flatten(id.data, hexToRgb(col.value)); if (f.type === 'jpg' || fmt.value === 'same') { /* flattened = opaque, any format ok */ } }
        else {
          const target = auto.checked ? guessBackground(id.data, ctx.width, ctx.height) : hexToRgb(src.value);
          const n = replaceColor(id.data, ctx.width, ctx.height, target, Number(tol.value), mode.value === 'remove' ? null : hexToRgb(col.value), { feather: Number(soft.value), contiguous: conn.checked });
          note = n ? `${n.toLocaleString()} pixels matching rgb(${target.r}, ${target.g}, ${target.b}) were changed.` : 'No pixels matched. Raise the tolerance or choose the colour manually.';
          if (mode.value === 'remove' && f.type === 'jpg') { f = pickFormat('png', ctx); note += ' Saved as PNG because JPG cannot be transparent.'; }
        }
        g.putImageData(id, 0, 0);
        return { blob: await canvasBlob(c, f.mime, f.type === 'png' ? undefined : 0.92), name: `${ctx.base}-bg.${f.ext}`, width: c.width, height: c.height, note };
      },
    };
  },
});
