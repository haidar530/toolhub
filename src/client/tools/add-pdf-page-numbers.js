import { h, field, selectEl, numberInput, button } from '../ui.js';
import { pdfTool, asBlob } from './_pdfTool.js';
export default (root) => {
  let api, token = 0, timer = 0, prevTouched = false;
  const pos = selectEl([['bottom-center', 'Bottom centre'], ['bottom-right', 'Bottom right'], ['bottom-left', 'Bottom left'], ['top-center', 'Top centre'], ['top-right', 'Top right'], ['top-left', 'Top left']], 'bottom-center');
  const fmt = selectEl([['{n}', '1, 2, 3'], ['Page {n}', 'Page 1'], ['{n} / {total}', '1 / 10'], ['Page {n} of {total}', 'Page 1 of 10'], ['- {n} -', '- 1 -']], '{n}');
  const size = numberInput(11, { min: 6, max: 40, step: 1 }), from = numberInput(1, { min: 1, step: 1 }), start = numberInput(1, { min: 0, max: 999999, step: 1 }), to = numberInput('', { min: 1, step: 1 });
  const prevNo = numberInput(1, { min: 1, step: 1 }), canvasBox = h('div', { class: 'pn-preview', style: { maxWidth: '100%', overflow: 'auto', textAlign: 'center' } }), caption = h('div', { class: 'hint', 'aria-live': 'polite' }), err = h('div', { class: 'status err', role: 'alert', hidden: true });
  size.setAttribute('aria-label', 'Font size'); from.setAttribute('aria-label', 'Start numbering from PDF page'); start.setAttribute('aria-label', 'Starting page number'); to.setAttribute('aria-label', 'End numbering at PDF page'); prevNo.setAttribute('aria-label', 'Preview PDF page');
  const total = () => api?.files[0]?.pages || 0;
  const settings = async () => { const E = await import('../../engines/pdf-processing/pdf.js'), n = E.resolveNumbering({ from: from.value, to: to.value || String(total()), start: start.value, pageCount: total() }), sz = Number(size.value); if (!(sz >= 6 && sz <= 40)) throw new Error('Font size must be between 6 and 40.'); return { E, n, opts: { position: pos.value, format: fmt.value, size: sz } }; };
  async function refresh() {
    const my = ++token, f = api?.files[0]; if (!f) return; err.hidden = true;
    try {
      const { E, n, opts } = await settings(), pn = Number(prevNo.value); if (!Number.isInteger(pn) || pn < 1 || pn > f.pages) throw new Error(`Preview page must be between 1 and ${f.pages}.`);
      const r = await E.previewNumberedPage(f.bytes, pn - 1, opts, n), { openPdfJs, renderPage } = await import('./_pdf.js'), doc = await openPdfJs(r.bytes);
      try { const { canvas } = await renderPage(doc, 1, 1.2); if (my !== token) return; canvas.style.maxWidth = '100%'; canvas.style.height = 'auto'; canvas.setAttribute('role', 'img'); canvas.setAttribute('aria-label', r.label === null ? `PDF page ${pn} stays unnumbered` : `PDF page ${pn} shows number ${r.label}`); canvasBox.replaceChildren(canvas); } finally { doc.destroy(); }
      caption.textContent = r.label === null ? `PDF page ${pn} of ${f.pages}: no number added.` : `PDF page ${pn} of ${f.pages}: shows the number ${r.label}. Numbers go on pages ${n.from}–${n.to} (${n.idx.length} page${n.idx.length === 1 ? '' : 's'}), from ${n.start} to ${n.last}.`;
    } catch (e) { if (my !== token) return; err.textContent = e.message; err.hidden = false; canvasBox.replaceChildren(); caption.textContent = ''; }
  }
  const later = () => { clearTimeout(timer); timer = setTimeout(refresh, 250); };
  const step = (d) => { prevTouched = true; const n = Math.min(total(), Math.max(1, (Number(prevNo.value) || 1) + d)); prevNo.value = n; later(); };
  [pos, fmt].forEach((c) => c.addEventListener('change', later)); [size, from, start, to, prevNo].forEach((c) => c.addEventListener('input', later));
  prevNo.addEventListener('input', () => { prevTouched = true; });
  from.addEventListener('input', () => { const v = Number(from.value); if (!prevTouched && Number.isInteger(v) && v >= 1 && v <= total()) prevNo.value = v; });
  api = pdfTool(root, {
    action: 'Add page numbers',
    setup(a) {
      a.onChange((files) => { const n = files[0]?.pages || 0; for (const c of [from, to, prevNo]) c.max = n; from.value = 1; prevNo.value = 1; prevTouched = false; to.value = n || ''; start.value = 1; if (n) refresh(); else { canvasBox.replaceChildren(); caption.textContent = ''; } });
      return {
        nodes: [h('div', { class: 'row' }, field('Position', pos), field('Format', fmt), field('Font size (pt)', size)),
          h('div', { class: 'row' }, field('Start numbering from PDF page', from, 'Earlier pages are left unchanged.'), field('Starting page number', start, 'The number shown on the first numbered page.'), field('End numbering at PDF page', to, 'Defaults to the last page.')), err,
          h('div', { class: 'card', style: { marginTop: '1rem' } }, h('div', { class: 'row', style: { alignItems: 'flex-end' } }, field('Preview PDF page', prevNo), h('span', { class: 'actions' }, button('Previous page', () => step(-1), 'btn-secondary'), button('Next page', () => step(1), 'btn-secondary'))), caption, canvasBox)],
        async run({ files }) {
          const { E, n, opts } = await settings(), f = files[0];
          const bytes = await E.addPageNumbers(f.bytes, { ...opts, start: n.start, pages: n.idx, sequential: true, total: n.last });
          return [{ name: `${f.base}-numbered.pdf`, blob: asBlob(bytes), note: `Numbers ${n.start}–${n.last} added to PDF pages ${n.from}–${n.to}${n.from > 1 || n.to < f.pages ? '; the other pages are unchanged' : ''}.` }];
        },
      };
    },
  });
  return api;
};
