import { h, field, selectEl, numberInput, button, download, dropzone, statusBox, urlTracker, seg, fmtBytes, copyButton } from '../ui.js';
import { decodeImage, makeCanvas, canvasBlob } from './_img.js';
import { buildIco } from '../../engines/image-processing/ico.js';
import { FAVICON_SIZES, faviconSnippet, webManifest } from '../../engines/design/layout.js';
export default (root) => {
  const msg = statusBox(), urls = urlTracker(); let bmp = null, mode = 'image', outputs = [];
  const text = h('input', { type: 'text', value: 'A', maxlength: 3, 'aria-label': 'Letters or emoji' }), tcolor = h('input', { type: 'color', value: '#ffffff', 'aria-label': 'Letter colour' }), bgc = h('input', { type: 'color', value: '#2563eb', 'aria-label': 'Background colour' }), useBg = h('input', { type: 'checkbox', checked: true }), shape = selectEl([['square', 'Square'], ['rounded', 'Rounded square'], ['circle', 'Circle']], 'rounded'), pad = h('input', { type: 'range', min: 0, max: 30, value: 8, 'aria-label': 'Padding', 'data-unit': '%' }), fit = selectEl([['contain', 'Fit whole image'], ['cover', 'Crop to fill']], 'contain'), appName = h('input', { type: 'text', value: 'My site', 'aria-label': 'Site name' });
  const imgOpts = h('div', { class: 'row' }, field('Non-square images', fit)), textOpts = h('div', { class: 'row', hidden: true }, field('Letters (1–3 characters)', text), field('Letter colour', tcolor));
  const m = seg([['image', 'From an image'], ['text', 'From letters']], 'image', (v) => { mode = v; imgOpts.hidden = v !== 'image'; textOpts.hidden = v !== 'text'; useBg.checked = v === 'text'; regenerate(); }, 'Source'); 
  const controls = h('div', { class: 'card' }, h('div', { class: 'row' }, h('label', { class: 'check', style: { alignSelf: 'end' } }, useBg, 'Fill background'), field('Background', bgc), field('Shape', shape), field('Padding', pad)), imgOpts, textOpts, field('Site name (for the manifest)', appName));
  const list = h('div', { class: 'file-list', 'aria-live': 'polite' }), extra = h('div', { class: 'actions' }), code = h('textarea', { rows: 6, readonly: true, 'aria-label': 'HTML to paste in your head section' });
  function shapePath(g, s) { g.beginPath(); if (shape.value === 'circle') g.arc(s / 2, s / 2, s / 2, 0, Math.PI * 2); else if (shape.value === 'rounded' && g.roundRect) g.roundRect(0, 0, s, s, s * 0.22); else g.rect(0, 0, s, s); g.closePath(); }
  function paint(s) {
    const c = makeCanvas(s, s), g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; shapePath(g, s); g.save(); g.clip(); if (useBg.checked) { g.fillStyle = bgc.value; g.fillRect(0, 0, s, s); } const p = (Number(pad.value) / 100) * s, inner = s - 2 * p;
    if (mode === 'text') { const t = text.value.trim() || '?'; g.fillStyle = tcolor.value; g.textAlign = 'center'; g.textBaseline = 'middle'; let fs = inner * (t.length > 1 ? 0.7 : 0.95); g.font = `700 ${fs}px system-ui, "Segoe UI", Arial, sans-serif`; while (g.measureText(t).width > inner && fs > 4) { fs *= 0.92; g.font = `700 ${fs}px system-ui, "Segoe UI", Arial, sans-serif`; } g.fillText(t, s / 2, s / 2 + fs * 0.04); }
    else if (bmp) { const k = fit.value === 'cover' ? Math.max(inner / bmp.width, inner / bmp.height) : Math.min(inner / bmp.width, inner / bmp.height), w = bmp.width * k, hh = bmp.height * k; g.drawImage(bmp, (s - w) / 2, (s - hh) / 2, w, hh); }
    g.restore(); return c;
  }
  let busy = false, again = false;
  async function regenerate() {
    if (mode === 'image' && !bmp) return; if (busy) { again = true; return; } busy = true; msg.clear(); list.replaceChildren(); extra.replaceChildren();
    try {
      outputs = []; for (const f of FAVICON_SIZES) { const cvs = paint(f.size), blob = await canvasBlob(cvs, 'image/png'); outputs.push({ name: f.name, blob, size: f.size, canvas: cvs }); }
      const ico = buildIco(await Promise.all([16, 32, 48].map(async (s) => ({ size: s, bytes: new Uint8Array(await (await canvasBlob(paint(s), 'image/png')).arrayBuffer()) })))); outputs.push({ name: 'favicon.ico', blob: new Blob([ico], { type: 'image/x-icon' }), size: 48, noPreview: true });
      outputs.push({ name: 'site.webmanifest', blob: new Blob([webManifest({ name: appName.value || 'My site', themeColor: bgc.value })], { type: 'application/manifest+json' }), text: true });
      for (const o of outputs) list.append(h('div', { class: 'file-row' }, o.canvas ? Object.assign(o.canvas, { ariaLabel: `${o.name} preview`, style: `width:${Math.min(o.size, 64)}px;height:${Math.min(o.size, 64)}px;background:repeating-conic-gradient(#8881 0% 25%, transparent 0% 50%) 50%/12px 12px` }) : null, h('div', { style: { flex: '1' } }, h('strong', {}, o.name), h('div', { class: 'hint' }, `${o.size ? `${o.size}×${o.size}px · ` : ''}${fmtBytes(o.blob.size)}`)), button('Download', () => download(o.blob, o.name, { keep: true }), 'btn-secondary', { 'aria-label': `Download ${o.name}` })));
      extra.append(button('Download all as ZIP', async () => { const { zipSync } = await import('fflate'), files = {}; for (const o of outputs) files[o.name] = new Uint8Array(await o.blob.arrayBuffer()); download(new Blob([zipSync(files, { level: 0 })], { type: 'application/zip' }), 'favicons.zip'); }, 'btn-primary')); code.value = faviconSnippet({ themeColor: bgc.value });
    } catch (e) { msg.set('err', e.message); } finally { busy = false; if (again) { again = false; regenerate(); } }
  }
  [text, tcolor, bgc, useBg, shape, pad, fit, appName].forEach((e) => e.addEventListener('input', () => { if (mode === 'text' || bmp) regenerate(); }));
  const dz = dropzone({ accept: 'image/*', title: 'Drop a logo or image here or click to choose', hint: 'A square image of at least 512 × 512 px works best', maxBytes: 30 * 1048576, onFiles: async ([f]) => { msg.clear(); try { const { bitmap } = await decodeImage(f); bmp?.close?.(); bmp = bitmap; const warn = Math.min(bitmap.width, bitmap.height) < 512 ? ' The image is smaller than 512 px, so the largest icons will look soft.' : ''; await regenerate(); if (warn) msg.set('warn', warn.trim()); } catch (e) { msg.set('err', e.message); } } });
  root.append(m, h('div', { style: { height: '.75rem' } }), dz, h('div', { style: { height: '1rem' } }), controls, msg, list, extra, field('Paste this into your page’s <head>', code), h('p', { class: 'hint', style: { marginTop: '1rem' } }, 'Upload the files to the root of your website (the same folder as your home page) so the links above work. Everything is generated in your browser.'));
  regenerateIfText();
  function regenerateIfText() { /* letters mode shows nothing until chosen */ }
};
