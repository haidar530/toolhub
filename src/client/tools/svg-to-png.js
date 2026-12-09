import { h, field, selectEl, numberInput } from '../ui.js';
import { imageTool, makeCanvas, canvasBlob } from './_img.js';

/** Parse + sanitise an SVG and load it as an <img>. Scripts never run in <img> context; we strip them anyway. */
async function decodeSvg(file) {
  // Drop inline event-handler attributes before parsing: some browsers try to compile them while parsing and the page CSP forbids that.
  const text = (await file.text()).replace(/\son[a-z]+\s*=\s*("[^"]*"|'[^']*')/gi, ''), doc = new DOMParser().parseFromString(text, 'image/svg+xml'), svg = doc.documentElement;
  if (!svg || svg.nodeName.toLowerCase() !== 'svg' || doc.querySelector('parsererror')) throw new Error(`${file.name} is not a valid SVG file.`);
  doc.querySelectorAll('script, foreignObject').forEach((n) => n.remove());
  doc.querySelectorAll('*').forEach((n) => [...n.attributes].forEach((a) => { if (/^on/i.test(a.name)) n.removeAttribute(a.name); }));
  const num = (v) => { const m = /^\s*([\d.]+)\s*(px)?\s*$/.exec(v || ''); return m ? parseFloat(m[1]) : 0; };
  let w = num(svg.getAttribute('width')), hh = num(svg.getAttribute('height')); const vb = (svg.getAttribute('viewBox') || '').trim().split(/[\s,]+/).map(Number);
  if ((!w || !hh) && vb.length === 4 && vb[2] > 0 && vb[3] > 0) { if (!w && !hh) { w = vb[2]; hh = vb[3]; } else if (!w) w = hh * vb[2] / vb[3]; else hh = w * vb[3] / vb[2]; }
  let defaulted = false; if (!w || !hh) { w = w || 512; hh = hh || 512; defaulted = true; }
  svg.setAttribute('width', String(w)); svg.setAttribute('height', String(hh)); if (!svg.getAttribute('xmlns')) svg.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
  const blob = new Blob([new XMLSerializer().serializeToString(svg)], { type: 'image/svg+xml' }), url = URL.createObjectURL(blob), img = new Image();
  try { await new Promise((res, rej) => { img.onload = res; img.onerror = () => rej(new Error(`${file.name} could not be rendered. It may use features browsers do not support in images.`)); img.src = url; }); } finally { setTimeout(() => URL.revokeObjectURL(url), 1000); }
  return { bitmap: Object.assign(img, { svgW: w, svgH: hh, defaulted, close() {} }), kind: 'svg' };
}
export default (root) => imageTool(root, { compare: false,
  accept: '.svg,image/svg+xml', title: 'Drop an SVG file here or click to choose', hint: 'SVG vector files · rendered on your device', multiple: true, zipName: 'svg-png', showSaving: false, decode: decodeSvg,
  setup(api) {
    const mode = selectEl([['1', '1× (original size)'], ['2', '2×'], ['3', '3×'], ['4', '4×'], ['width', 'Custom width…']], '1'), cw = numberInput(1024, { min: 16, max: 8000, step: 1 }); cw.setAttribute('aria-label', 'Custom width in pixels');
    const cwF = h('div', { hidden: true }, field('Width (px)', cw)), bgOn = h('input', { type: 'checkbox' }), bg = h('input', { type: 'color', value: '#ffffff', 'aria-label': 'Background colour' });
    mode.addEventListener('input', () => { cwF.hidden = mode.value !== 'width'; }); [mode, cw, bgOn, bg].forEach((e) => e.addEventListener('input', api.rerun));
    return {
      nodes: [h('div', { class: 'row' }, field('Size', mode), cwF, h('label', { class: 'check', style: { alignSelf: 'end' } }, bgOn, 'Solid background'), field('Background colour', bg)), h('p', { class: 'hint' }, 'The SVG is drawn by your browser as an image, so scripts inside it never run and linked external images or fonts are not loaded. Text that uses fonts you do not have may render in a fallback font.')],
      async run(ctx) {
        const img = ctx.bitmap; const w0 = img.svgW, h0 = img.svgH; let W, H;
        if (mode.value === 'width') { W = Math.round(Number(cw.value)); H = Math.round(W * h0 / w0); } else { W = Math.round(w0 * Number(mode.value)); H = Math.round(h0 * Number(mode.value)); }
        if (!(W >= 1 && H >= 1) || W * H > 80e6) throw new Error(`The output size ${W}×${H} is not possible. Choose a smaller size.`);
        const c = makeCanvas(W, H), g = c.getContext('2d'); if (bgOn.checked) { g.fillStyle = bg.value; g.fillRect(0, 0, W, H); } g.drawImage(img, 0, 0, W, H);
        return { blob: await canvasBlob(c, 'image/png'), name: `${ctx.base}.png`, width: W, height: H, note: img.defaulted ? 'This SVG has no width, height or viewBox, so a 512×512 canvas was assumed.' : '' };
      },
    };
  },
});
