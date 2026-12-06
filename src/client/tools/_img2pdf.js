import { h, field, selectEl, numberInput, button, download, dropzone, statusBox, progressBar, fmtBytes, baseName, sniff } from '../ui.js';
import { decodeImage, drawTo, canvasBlob } from './_img.js';
import { imagesToPdf } from '../../engines/pdf-processing/pdf.js';

/** types: allowed sniff() kinds, e.g. ['jpeg'] */
export function imagesToPdfTool(root, { types, label, accept }) {
  const msg = statusBox(), prog = progressBar(); let items = [];
  const list = h('div', { class: 'file-list' }), controls = h('div', { class: 'card', hidden: true }), result = h('div', { 'aria-live': 'polite' });
  const size = selectEl([['A4', 'A4'], ['Letter', 'US Letter'], ['Legal', 'US Legal'], ['A5', 'A5'], ['image', 'Same size as each image']], 'A4'), orient = selectEl([['auto', 'Automatic'], ['portrait', 'Portrait'], ['landscape', 'Landscape']], 'auto'), margin = numberInput(24, { min: 0, max: 200, step: 1 });
  margin.setAttribute('aria-label', 'Margin in points');
  const dz = dropzone({ accept, multiple: true, title: `Drop ${label} here or click to choose`, hint: 'Add several to make a multi-page PDF · processed on your device', maxBytes: 60 * 1048576, onFiles: async (files) => {
    msg.clear(); result.replaceChildren(); const errs = [];
    for (const f of files) {
      if (items.length >= 100) { errs.push('Up to 100 images can be added at once.'); break; }
      try { const kind = await sniff(f); if (types && kind && !types.includes(kind)) throw new Error(`${f.name} is not a ${label.replace(/s$/, '')} file${kind ? ` (it looks like ${kind.toUpperCase()})` : ''}.`); const { bitmap } = await decodeImage(f); items.push({ file: f, bitmap, kind, name: f.name }); } catch (e) { errs.push(e.message); }
    }
    if (errs.length) msg.set('err', errs.join(' ')); render();
  } });
  function render() {
    controls.hidden = !items.length; list.replaceChildren(...items.map((it, i) => h('div', { class: 'file-row' }, h('div', { style: { flex: '1', minWidth: '0' } }, h('strong', { style: { overflowWrap: 'anywhere' } }, `${i + 1}. ${it.name}`), h('div', { class: 'hint' }, `${it.bitmap.width}×${it.bitmap.height}px · ${fmtBytes(it.file.size)}`)),
      h('span', { class: 'actions' }, button('↑', () => mv(i, -1), 'btn-secondary', { 'aria-label': `Move ${it.name} up`, disabled: i === 0 }), button('↓', () => mv(i, 1), 'btn-secondary', { 'aria-label': `Move ${it.name} down`, disabled: i === items.length - 1 }), button('Remove', () => { items[i].bitmap.close?.(); items.splice(i, 1); result.replaceChildren(); render(); }, 'btn-secondary', { 'aria-label': `Remove ${it.name}` })))));
  }
  const mv = (i, d) => { const j = i + d; if (j < 0 || j >= items.length) return; [items[i], items[j]] = [items[j], items[i]]; render(); };
  async function make() {
    msg.clear(); result.replaceChildren(); if (!items.length) return; btn.disabled = true; btn.textContent = 'Creating PDF…';
    try {
      const imgs = []; let k = 0;
      for (const it of items) {
        prog.set(++k / (items.length + 1));
        if (it.kind === 'jpeg' || it.kind === 'png') imgs.push({ type: it.kind, bytes: new Uint8Array(await it.file.arrayBuffer()) });
        else { const c = drawTo(it.bitmap, it.bitmap.width, it.bitmap.height, { bg: '#ffffff', smooth: false }); imgs.push({ type: 'jpeg', bytes: new Uint8Array(await (await canvasBlob(c, 'image/jpeg', 0.92)).arrayBuffer()) }); }
      }
      const bytes = await imagesToPdf(imgs, { pageSize: size.value === 'image' ? 'A4' : size.value, fit: size.value === 'image' ? 'image' : 'page', orientation: orient.value, margin: Number(margin.value) || 0 });
      const blob = new Blob([bytes], { type: 'application/pdf' }), name = `${items.length === 1 ? baseName(items[0].name) : 'images'}.pdf`;
      result.append(h('div', { class: 'file-row' }, h('div', { style: { flex: '1' } }, h('strong', {}, name), h('div', { class: 'hint' }, `${items.length} page${items.length === 1 ? '' : 's'} · ${fmtBytes(blob.size)}`)), button('Download PDF', () => download(blob, name), 'btn-primary')));
    } catch (e) { msg.set('err', e.message || 'The PDF could not be created.'); } finally { btn.disabled = false; btn.textContent = 'Create PDF'; prog.set(0, false); }
  }
  const btn = button('Create PDF', make, 'btn-primary');
  controls.append(h('div', { class: 'row' }, field('Page size', size), field('Orientation', orient), field('Margin (pt)', margin)), h('p', { class: 'hint' }, 'JPG and PNG files are embedded as they are, so quality is not reduced. Other formats are converted to high-quality JPG first. Images are scaled to fit inside the margins without stretching.'));
  root.append(dz, h('div', { style: { height: '1rem' } }), msg, list, controls, h('div', { class: 'actions', style: { margin: '1rem 0' } }, btn), prog, result, h('p', { class: 'hint' }, 'Your images stay on your device and are never uploaded.'));
}
