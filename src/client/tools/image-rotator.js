import { h, field, selectEl, numberInput } from '../ui.js';
import { imageTool, makeCanvas, canvasBlob, pickFormat, FORMAT_OPTIONS } from './_img.js';
import { rotatedBounds } from '../../engines/image-processing/geometry.js';
export default (root) => imageTool(root, {
  multiple: true, zipName: 'rotated-images', showSaving: false,
  setup(api) {
    const rot = selectEl([['0', 'No rotation'], ['90', '90° clockwise'], ['180', '180°'], ['270', '90° counter-clockwise'], ['custom', 'Custom angle…']], '90');
    const ang = numberInput(15, { min: -360, max: 360, step: 0.5 }); ang.setAttribute('aria-label', 'Custom angle in degrees (clockwise)');
    const angF = h('div', { hidden: true }, field('Angle (degrees, clockwise)', ang));
    const fh = h('input', { type: 'checkbox' }), fv = h('input', { type: 'checkbox' }), bg = h('input', { type: 'color', value: '#ffffff', 'aria-label': 'Fill colour for custom angles' }), tr = h('input', { type: 'checkbox', checked: true }), fmt = selectEl(FORMAT_OPTIONS, 'same');
    rot.addEventListener('input', () => { angF.hidden = rot.value !== 'custom'; });
    [rot, ang, fh, fv, bg, tr, fmt].forEach((e) => e.addEventListener('input', api.rerun));
    return {
      nodes: [h('div', { class: 'row' }, field('Rotate', rot), field('Output format', fmt)), angF, h('div', { class: 'row' }, h('label', { class: 'check' }, fh, 'Flip horizontally'), h('label', { class: 'check' }, fv, 'Flip vertically')), h('div', { class: 'row' }, h('label', { class: 'check' }, tr, 'Transparent corners for custom angles (PNG/WebP)'), field('Fill colour', bg))],
      async run(ctx) {
        const deg = rot.value === 'custom' ? Number(ang.value) || 0 : Number(rot.value), f = pickFormat(fmt.value, ctx);
        const size = Number.isInteger(deg / 90) ? ((deg / 90) % 2 !== 0 ? { width: ctx.height, height: ctx.width } : { width: ctx.width, height: ctx.height }) : rotatedBounds(ctx.width, ctx.height, deg);
        if (size.width * size.height > 100e6) throw new Error('The rotated image would be too large for the browser.');
        const c = makeCanvas(size.width, size.height), g = c.getContext('2d'); const fill = f.type === 'jpg' || !tr.checked;
        if (fill || Number.isInteger(deg / 90) === false && f.type === 'jpg') { g.fillStyle = f.type === 'jpg' && tr.checked ? '#ffffff' : bg.value; g.fillRect(0, 0, c.width, c.height); }
        g.translate(c.width / 2, c.height / 2); g.rotate((deg * Math.PI) / 180); g.scale(fh.checked ? -1 : 1, fv.checked ? -1 : 1); g.imageSmoothingQuality = 'high'; g.drawImage(ctx.bitmap, -ctx.width / 2, -ctx.height / 2);
        const blob = await canvasBlob(c, f.mime, f.type === 'png' ? undefined : 0.92);
        return { blob, name: `${ctx.base}-rotated.${f.ext}`, width: size.width, height: size.height };
      },
    };
  },
});
