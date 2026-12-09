import { h, field, selectEl, numberInput, seg } from '../ui.js';
import { imageTool, makeCanvas, canvasBlob, pickFormat, FORMAT_OPTIONS, decodeImage } from './_img.js';
import { anchorPosition, tileCenters } from '../../engines/design/layout.js';
export default (root) => imageTool(root, {
  multiple: true, zipName: 'watermarked', showSaving: false,
  setup(api) {
    let kind = 'text', logo = null;
    const text = h('input', { type: 'text', value: '© Your Name', 'aria-label': 'Watermark text' }), color = h('input', { type: 'color', value: '#ffffff', 'aria-label': 'Text colour' }), shadow = h('input', { type: 'checkbox', checked: true });
    const size = h('input', { type: 'range', min: 2, max: 60, value: 25, 'aria-label': 'Size as percent of image width', 'data-unit': '%' }), op = h('input', { type: 'range', min: 5, max: 100, value: 55, 'aria-label': 'Opacity', 'data-unit': '%' }), rot = h('input', { type: 'range', min: -90, max: 90, value: 0, 'aria-label': 'Rotation', 'data-unit': '°' });
    const pos = selectEl([['bottom-right', 'Bottom right'], ['bottom-center', 'Bottom centre'], ['bottom-left', 'Bottom left'], ['center', 'Centre'], ['top-right', 'Top right'], ['top-center', 'Top centre'], ['top-left', 'Top left'], ['tile', 'Repeat across the image']], 'bottom-right'), margin = h('input', { type: 'range', min: 0, max: 15, value: 3, 'aria-label': 'Margin', 'data-unit': '%' }), fmt = selectEl(FORMAT_OPTIONS, 'same');
    const logoIn = h('input', { type: 'file', accept: 'image/*', 'aria-label': 'Logo image' }), logoMsg = h('span', { class: 'hint' }); logoIn.addEventListener('change', async () => { logoMsg.textContent = ''; const f = logoIn.files[0]; if (!f) { logo = null; return api.rerun(); } try { logo?.bitmap.close?.(); logo = await decodeImage(f); logoMsg.textContent = `${f.name} (${logo.bitmap.width}×${logo.bitmap.height})`; } catch (e) { logo = null; api.msg.set('err', e.message); } api.rerun(); });
    const textBox = h('div', { class: 'row' }, field('Text', text), field('Colour', color), h('label', { class: 'check', style: { alignSelf: 'end' } }, shadow, 'Soft shadow')), imgBox = h('div', { hidden: true }, field('Logo or stamp (PNG with transparency works best)', logoIn), logoMsg);
    const k = seg([['text', 'Text'], ['image', 'Image / logo']], 'text', (v) => { kind = v; textBox.hidden = v !== 'text'; imgBox.hidden = v !== 'image'; api.rerun(); }, 'Watermark type');
    [text, color, shadow, size, op, rot, pos, margin, fmt].forEach((e) => e.addEventListener('input', api.rerun));
    return {
      nodes: [k, textBox, imgBox, h('div', { class: 'row' }, field('Size', size), field('Opacity', op), field('Rotation', rot)), h('div', { class: 'row' }, field('Position', pos), field('Margin', margin), field('Output format', fmt)), h('p', { class: 'hint' }, 'A visible watermark discourages casual copying but can be cropped or painted out; it is not copy protection.')],
      async run(ctx) {
        const W = ctx.width, H = ctx.height, c = makeCanvas(W, H), g = c.getContext('2d'), f = pickFormat(fmt.value, ctx); if (f.type === 'jpg') { g.fillStyle = '#fff'; g.fillRect(0, 0, W, H); } g.drawImage(ctx.bitmap, 0, 0);
        let bw, bh, draw; const target = (Number(size.value) / 100) * W;
        if (kind === 'text') { const t = text.value; if (!t.trim()) throw new Error('Enter the watermark text.'); const fs = Math.max(8, target / Math.max(2, t.length * 0.55)); g.font = `700 ${fs}px Arial, Helvetica, sans-serif`; bw = g.measureText(t).width; bh = fs * 1.15; draw = () => { g.textBaseline = 'middle'; g.textAlign = 'center'; g.fillStyle = color.value; if (shadow.checked) { g.shadowColor = 'rgba(0,0,0,.6)'; g.shadowBlur = fs * 0.12; g.shadowOffsetY = fs * 0.04; } g.fillText(t, 0, 0); g.shadowColor = 'transparent'; }; }
        else { if (!logo) throw new Error('Choose a logo or stamp image to place on the picture.'); bw = target; bh = (target * logo.bitmap.height) / logo.bitmap.width; draw = () => g.drawImage(logo.bitmap, -bw / 2, -bh / 2, bw, bh); }
        g.globalAlpha = Number(op.value) / 100; const ang = (Number(rot.value) * Math.PI) / 180, put = (cx, cy) => { g.save(); g.translate(cx, cy); g.rotate(ang); draw(); g.restore(); };
        if (pos.value === 'tile') { const sx = bw * 1.8 + 20, sy = bh * 3.2 + 20; tileCenters(W, H, sx, sy).forEach((p) => put(p.x, p.y)); }
        else { const m = (Number(margin.value) / 100) * W, rb = { w: Math.abs(bw * Math.cos(ang)) + Math.abs(bh * Math.sin(ang)), h: Math.abs(bw * Math.sin(ang)) + Math.abs(bh * Math.cos(ang)) }, a = anchorPosition(pos.value, W, H, rb.w, rb.h, m); put(a.x + rb.w / 2, a.y + rb.h / 2); }
        g.globalAlpha = 1; return { blob: await canvasBlob(c, f.mime, f.type === 'png' ? undefined : 0.92), name: `${ctx.base}-watermarked.${f.ext}`, width: W, height: H };
      },
    };
  },
});
