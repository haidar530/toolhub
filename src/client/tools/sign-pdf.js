import { h, field, selectEl, numberInput, button, download, dropzone, statusBox, seg, urlTracker, sniff, baseName } from '../ui.js';
import { makeCanvas, canvasBlob, decodeImage } from './_img.js';
import { replaceColor, guessBackground } from '../../engines/image-processing/pixels.js';

/** Crop a canvas to its non-transparent pixels (with a little padding). Returns null when empty. */
function trim(canvas) {
  const g = canvas.getContext('2d', { willReadFrequently: true }), { width: w, height: hh } = canvas, d = g.getImageData(0, 0, w, hh).data; let x0 = w, y0 = hh, x1 = -1, y1 = -1;
  for (let y = 0; y < hh; y++) for (let x = 0; x < w; x++) if (d[(y * w + x) * 4 + 3] > 8) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  if (x1 < 0) return null; const pad = 6; x0 = Math.max(0, x0 - pad); y0 = Math.max(0, y0 - pad); x1 = Math.min(w - 1, x1 + pad); y1 = Math.min(hh - 1, y1 + pad);
  const out = makeCanvas(x1 - x0 + 1, y1 - y0 + 1); out.getContext('2d').drawImage(canvas, x0, y0, out.width, out.height, 0, 0, out.width, out.height); return out;
}
export default (root) => {
  const msg = statusBox(), urls = urlTracker(); let pdfBytes = null, doc = null, name = 'document', pageNo = 1, total = 0, sig = null; const place = { x: 0.55, y: 0.82, w: 0.25 };
  // ---- preview
  const stage = h('div', { class: 'sign-stage', hidden: true }), cv = h('canvas', { 'aria-label': 'PDF page preview' }), ov = h('img', { class: 'sign-overlay', alt: 'Your signature (drag to move)', hidden: true, draggable: false });
  stage.append(cv, ov);
  const pageIn = numberInput(1, { min: 1, step: 1 }); pageIn.setAttribute('aria-label', 'Page to preview'); const pageInfo = h('span', { class: 'hint' });
  const apply = selectEl([['current', 'This page only'], ['all', 'Every page'], ['last', 'Last page only'], ['first', 'First page only']], 'current'); apply.setAttribute('aria-label', 'Apply signature to');
  const sizeIn = h('input', { type: 'range', min: 5, max: 70, value: 25, 'aria-label': 'Signature width', 'data-unit': '% of page width' }); sizeIn.addEventListener('input', () => { place.w = Number(sizeIn.value) / 100; layoutOverlay(); });
  async function showPage() {
    const { renderPage } = await import('./_pdf.js'), maxW = Math.min(stage.parentElement.clientWidth || 700, 760), probe = await doc.getPage(pageNo), vp = probe.getViewport({ scale: 1 }), scale = Math.min(1.6, maxW / vp.width);
    const { canvas } = await renderPage(doc, pageNo, scale); cv.width = canvas.width; cv.height = canvas.height; cv.getContext('2d').drawImage(canvas, 0, 0); cv.style.width = `${canvas.width}px`; cv.style.height = `${canvas.height}px`; stage.style.width = `${canvas.width}px`; stage.style.height = `${canvas.height}px`; pageInfo.textContent = `Page ${pageNo} of ${total}`; layoutOverlay();
  }
  function layoutOverlay() {
    ov.hidden = !sig; if (!sig) return; const W = cv.clientWidth || cv.width, Hh = cv.clientHeight || cv.height, w = place.w * W, hgt = w * sig.h / sig.w;
    place.x = Math.min(Math.max(0, place.x), Math.max(0, 1 - place.w)); place.y = Math.min(Math.max(0, place.y), Math.max(0, 1 - hgt / Hh));
    ov.style.width = `${w}px`; ov.style.left = `${place.x * W}px`; ov.style.top = `${place.y * Hh}px`;
  }
  let drag = null; ov.addEventListener('pointerdown', (e) => { e.preventDefault(); ov.setPointerCapture(e.pointerId); drag = { sx: e.clientX, sy: e.clientY, x: place.x, y: place.y }; });
  ov.addEventListener('pointermove', (e) => { if (!drag) return; place.x = drag.x + (e.clientX - drag.sx) / cv.clientWidth; place.y = drag.y + (e.clientY - drag.sy) / cv.clientHeight; layoutOverlay(); }); ov.addEventListener('pointerup', () => { drag = null; }); ov.addEventListener('pointercancel', () => { drag = null; });
  ov.addEventListener('keydown', (e) => { const d = 0.01, m = { ArrowLeft: [-d, 0], ArrowRight: [d, 0], ArrowUp: [0, -d], ArrowDown: [0, d] }[e.key]; if (m) { e.preventDefault(); place.x += m[0]; place.y += m[1]; layoutOverlay(); } }); ov.tabIndex = 0;
  // ---- signature creation
  const color = h('input', { type: 'color', value: '#111827', 'aria-label': 'Ink colour' });
  const pad = h('canvas', { width: 960, height: 320, class: 'sign-pad', 'aria-label': 'Signature drawing area. Draw with mouse, finger or pen.' }), pg = pad.getContext('2d'); let drawing = false, drewAny = false, last = null;
  const pos = (e) => { const r = pad.getBoundingClientRect(); return { x: (e.clientX - r.left) * pad.width / r.width, y: (e.clientY - r.top) * pad.height / r.height }; };
  pad.addEventListener('pointerdown', (e) => { e.preventDefault(); pad.setPointerCapture(e.pointerId); drawing = true; last = pos(e); pg.fillStyle = color.value; pg.beginPath(); pg.arc(last.x, last.y, 3, 0, 7); pg.fill(); drewAny = true; });
  pad.addEventListener('pointermove', (e) => { if (!drawing) return; const p = pos(e); pg.strokeStyle = color.value; pg.lineWidth = 6; pg.lineCap = pg.lineJoin = 'round'; pg.beginPath(); pg.moveTo(last.x, last.y); pg.lineTo(p.x, p.y); pg.stroke(); last = p; });
  const stop = () => { drawing = false; }; pad.addEventListener('pointerup', stop); pad.addEventListener('pointercancel', stop);
  const drawPane = h('div', {}, pad, h('div', { class: 'actions' }, field('Ink', color), button('Clear', () => { pg.clearRect(0, 0, pad.width, pad.height); drewAny = false; }, 'btn-secondary'), button('Use this signature', () => useCanvas(pad, drewAny, 'Draw your signature in the box first.'), 'btn-primary')));
  const txt = h('input', { type: 'text', placeholder: 'Type your name', 'aria-label': 'Name to sign' }), fontSel = selectEl([['"Brush Script MT","Segoe Script","Snell Roundhand","Apple Chancery",cursive', 'Script'], ['"Georgia","Times New Roman",serif', 'Serif italic'], ['"Segoe Print","Bradley Hand","Comic Sans MS",cursive', 'Handwritten']], '"Brush Script MT","Segoe Script","Snell Roundhand","Apple Chancery",cursive'); fontSel.setAttribute('aria-label', 'Signature style');
  const typePane = h('div', { hidden: true }, h('div', { class: 'row' }, field('Name', txt), field('Style', fontSel)), h('div', { class: 'actions' }, button('Use this signature', () => { const t = txt.value.trim(); if (!t) { msg.set('err', 'Type your name first.'); return; } const c = makeCanvas(1400, 260), g = c.getContext('2d'); g.fillStyle = color.value; g.font = `italic 150px ${fontSel.value}`; g.textBaseline = 'middle'; g.fillText(t, 20, 135, 1360); useCanvas(c, true); }, 'btn-primary')));
  const clean = h('input', { type: 'checkbox', checked: true }), upDz = dropzone({ accept: 'image/*', title: 'Drop a picture of your signature or click to choose', hint: 'Photo or scan on white paper works best', maxBytes: 20 * 1048576, onFiles: async ([f]) => {
    msg.clear(); try { const { bitmap } = await decodeImage(f); const s = Math.min(1, 1400 / bitmap.width), c = makeCanvas(bitmap.width * s, bitmap.height * s), g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(bitmap, 0, 0, c.width, c.height); bitmap.close?.();
      if (clean.checked) { const id = g.getImageData(0, 0, c.width, c.height); replaceColor(id.data, c.width, c.height, guessBackground(id.data, c.width, c.height), 60, null, { feather: 50, contiguous: false }); g.putImageData(id, 0, 0); } useCanvas(c, true); } catch (e) { msg.set('err', e.message); } } });
  const upPane = h('div', { hidden: true }, h('label', { class: 'check' }, clean, 'Remove the paper background (make it transparent)'), upDz);
  const panes = { draw: drawPane, type: typePane, upload: upPane }; const tabs = seg([['draw', 'Draw'], ['type', 'Type'], ['upload', 'Upload']], 'draw', (v) => Object.entries(panes).forEach(([k, el]) => { el.hidden = k !== v; }), 'Signature method');
  async function useCanvas(c, ok, emptyMsg) {
    msg.clear(); if (!ok) { msg.set('err', emptyMsg || 'Nothing to use yet.'); return; } const t = trim(c); if (!t) { msg.set('err', 'The signature is empty. Draw or choose something visible.'); return; }
    const blob = await canvasBlob(t, 'image/png'); if (sig?.url) urls.revoke(sig.url); sig = { blob, url: urls.make(blob), w: t.width, h: t.height }; ov.src = sig.url; if (doc) { layoutOverlay(); msg.set('ok', 'Signature ready. Drag it on the page to position it, then download.'); } else msg.set('ok', 'Signature ready. Now add the PDF you want to sign.');
    ov.onload = layoutOverlay;
  }
  // ---- load pdf
  const dz = dropzone({ accept: 'application/pdf,.pdf', title: 'Drop the PDF to sign here or click to choose', hint: 'Processed on your device, never uploaded', maxBytes: 150 * 1048576, onFiles: async ([f]) => {
    msg.clear(); if ((await sniff(f)) !== 'pdf') { msg.set('err', `${f.name} is not a PDF file.`); return; }
    try { const { openPdfJs } = await import('./_pdf.js'), { loadPdf } = await import('../../engines/pdf-processing/pdf.js'); pdfBytes = new Uint8Array(await f.arrayBuffer()); await loadPdf(pdfBytes); doc?.destroy(); doc = await openPdfJs(pdfBytes); total = doc.numPages; pageNo = 1; pageIn.value = 1; pageIn.max = total; name = baseName(f.name); work.hidden = false; stage.hidden = false; await showPage(); }
    catch (e) { work.hidden = true; msg.set('err', e.message); }
  } });
  pageIn.addEventListener('input', async () => { const n = Math.round(Number(pageIn.value)); if (n >= 1 && n <= total && n !== pageNo) { pageNo = n; await showPage(); } });
  const done = h('div', { 'aria-live': 'polite' });
  async function sign() {
    msg.clear(); if (!sig) { msg.set('err', 'Create your signature first (draw, type or upload).'); return; } if (!pdfBytes) return;
    try {
      const E = await import('../../engines/pdf-processing/pdf.js'), pages = apply.value === 'all' ? Array.from({ length: total }, (_, i) => i) : apply.value === 'last' ? [total - 1] : apply.value === 'first' ? [0] : [pageNo - 1], H0 = cv.clientHeight || cv.height, W0 = cv.clientWidth || cv.width;
      const bytes = await E.stampImage(pdfBytes, new Uint8Array(await sig.blob.arrayBuffer()), { pages, x: place.x, y: place.y, width: place.w }), out = new Blob([bytes], { type: 'application/pdf' }); download(out, `${name}-signed.pdf`); msg.set('ok', `Signed ${pages.length} page${pages.length === 1 ? '' : 's'}. The file ${name}-signed.pdf was downloaded.`);
    } catch (e) { msg.set('err', e.message || 'The PDF could not be signed.'); }
  }
  const work = h('div', { hidden: true }, h('div', { class: 'row', style: { alignItems: 'end' } }, field('Preview page', pageIn), pageInfo, field('Apply to', apply), field('Signature size', sizeIn)), h('div', { class: 'crop-wrap' }, stage), h('div', { class: 'actions' }, button('Sign and download PDF', sign, 'btn-primary')), done);
  root.append(dz, h('div', { style: { height: '1rem' } }), msg, work, h('div', { class: 'card', style: { marginTop: '1rem' } }, h('h2', { style: { fontSize: '1.05rem' } }, '1. Create your signature'), tabs, drawPane, typePane, upPane),
    h('div', { class: 'status warn', style: { marginTop: '1rem' } }, h('span', {}, h('strong', {}, 'This adds a picture of your signature. '), 'It is not a certificate-based digital signature, so it does not prove who signed or detect later changes. Many contracts accept it, but some require a qualified e-signature service.')),
    h('p', { class: 'hint' }, 'Your PDF and signature stay on your device and are never uploaded.'));
};
