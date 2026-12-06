import { h, field, selectEl, fmtBytes } from '../ui.js';
import { pdfTool, asBlob } from './_pdfTool.js';
import { canvasBlob } from './_img.js';
const LEVELS = { light: { dpi: 200, q: 0.85, label: 'Light (200 DPI, high quality)' }, balanced: { dpi: 150, q: 0.72, label: 'Balanced (150 DPI)' }, strong: { dpi: 100, q: 0.55, label: 'Strong (100 DPI, smallest)' } };
export default (root) => pdfTool(root, {
  engine: 'js', action: 'Compress PDF',
  setup() {
    const mode = selectEl([['optimize', 'Optimise structure only (keeps text selectable, small savings)'], ['images', 'Convert pages to compressed images (big savings, text no longer selectable)']], 'optimize'), level = selectEl(Object.entries(LEVELS).map(([k, v]) => [k, v.label]), 'balanced'), lF = field('Compression level', level); lF.hidden = true;
    mode.addEventListener('input', () => { lF.hidden = mode.value !== 'images'; });
    return {
      nodes: [h('div', { class: 'row' }, field('Method', mode), lF), h('div', { class: 'status info' }, h('span', {}, h('strong', {}, 'Please note: '), 'Browsers cannot re-compress the images inside a PDF without a full PDF engine. “Optimise” rewrites the file structure and usually saves little. “Convert pages to images” redraws each page as a JPEG, which can shrink scanned or image-heavy PDFs a lot, but links, form fields and searchable text are lost. Your original is never changed, and if the result would be larger you will be told.'))],
      async run({ files, progress }) {
        const f = files[0], E = await import('../../engines/pdf-processing/pdf.js'); let bytes, note;
        if (mode.value === 'optimize') { progress(0.3); bytes = await E.optimizePdf(f.bytes); }
        else {
          const { openPdfJs, renderPage } = await import('./_pdf.js'), L = LEVELS[level.value], doc = await openPdfJs(f.bytes), pages = [];
          if (f.pages > 150) { doc.destroy(); throw new Error('This method supports up to 150 pages at a time. Split the PDF first.'); }
          try { for (let i = 1; i <= f.pages; i++) { const { canvas, width, height } = await renderPage(doc, i, L.dpi / 72, { background: '#ffffff' }); const jpeg = new Uint8Array(await (await canvasBlob(canvas, 'image/jpeg', L.q)).arrayBuffer()); pages.push({ jpeg, width, height }); canvas.width = canvas.height = 0; progress(i / f.pages * 0.95); } } finally { doc.destroy(); }
          bytes = await E.pdfFromPageImages(pages); note = 'Pages were converted to images: text is no longer selectable or searchable.';
        }
        if (bytes.length >= f.bytes.length) return [{ name: `${f.base}-original.pdf`, blob: asBlob(f.bytes), note: `Could not make this file smaller (${fmtBytes(f.bytes.length)} → ${fmtBytes(bytes.length)}), so the original is returned unchanged. ${mode.value === 'optimize' ? 'Try the page-image method if the PDF contains scans or large pictures.' : 'It is probably already well compressed or mostly text.'}` }];
        const saved = Math.round((1 - bytes.length / f.bytes.length) * 1000) / 10;
        return [{ name: `${f.base}-compressed.pdf`, blob: asBlob(bytes), note: `${fmtBytes(f.bytes.length)} → ${fmtBytes(bytes.length)} (${saved}% smaller).${note ? ' ' + note : ''}` }];
      },
    };
  },
});
