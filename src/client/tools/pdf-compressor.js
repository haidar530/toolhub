import { h, field, selectEl, fmtBytes } from '../ui.js';
import { pdfTool, asBlob } from './_pdfTool.js';
import { canvasBlob } from './_img.js';
const LEVELS = { light: { dpi: 200, q: 0.85, side: 2400, label: 'Light (best quality, smaller savings)' }, balanced: { dpi: 150, q: 0.72, side: 1600, label: 'Balanced (recommended)' }, strong: { dpi: 100, q: 0.55, side: 1100, label: 'Strong (smallest, visible quality loss)' } };
export default (root) => pdfTool(root, {
  engine: 'js', action: 'Compress PDF',
  setup() {
    const mode = selectEl([['recompress', 'Recompress embedded images (recommended: text stays selectable)'], ['optimize', 'Optimise structure only (keeps text selectable, small savings)'], ['images', 'Convert pages to compressed images (biggest savings, text no longer selectable)']], 'recompress'), level = selectEl(Object.entries(LEVELS).map(([k, v]) => [k, v.label]), 'balanced'), lF = field('Compression level', level); 
    mode.addEventListener('input', () => { lF.hidden = mode.value === 'optimize'; });
    return {
      nodes: [h('div', { class: 'row' }, field('Method', mode), lF), h('div', { class: 'status info' }, h('span', {}, h('strong', {}, 'Which method? '), '“Recompress embedded images” shrinks the JPEG photos inside the PDF and keeps text, fonts, links and layout intact. “Optimise structure” only rewrites the file and usually saves little. “Convert pages to images” redraws every page as a picture: it gives the biggest saving for scans but removes selectable text and links. PDFs that are already optimised (mostly text, or images that are already small) may not shrink: you will be told, and the original is returned unchanged. Savings depend on the file; no result is guaranteed.'))],
      async run({ files, progress }) {
        const f = files[0], E = await import('../../engines/pdf-processing/pdf.js'); let bytes, note;
        if (mode.value === 'optimize') { progress(0.3); bytes = await E.optimizePdf(f.bytes); }
        else if (mode.value === 'recompress') {
          const { recompressPdfImages } = await import('./_pdfimages.js'), L = LEVELS[level.value];
          const r = await recompressPdfImages(f.bytes, { quality: L.q, maxSide: L.side, progress: (x) => progress(x * 0.9) }); bytes = r.bytes;
          note = r.changed ? `${r.changed} of ${r.found} embedded JPEG image${r.found === 1 ? '' : 's'} recompressed; text and layout unchanged.` : (r.found ? 'The embedded images are already small or well compressed, so none were changed.' : 'No embedded JPEG images were found (this PDF is mostly text, vector graphics or uses other image types), so only the file structure was rewritten.');
        }
        else {
          const { openPdfJs, renderPage } = await import('./_pdf.js'), L = LEVELS[level.value], doc = await openPdfJs(f.bytes), pages = [];
          if (f.pages > 150) { doc.destroy(); throw new Error('This method supports up to 150 pages at a time. Split the PDF first.'); }
          try { for (let i = 1; i <= f.pages; i++) { const { canvas, width, height } = await renderPage(doc, i, L.dpi / 72, { background: '#ffffff' }); const jpeg = new Uint8Array(await (await canvasBlob(canvas, 'image/jpeg', L.q)).arrayBuffer()); pages.push({ jpeg, width, height }); canvas.width = canvas.height = 0; progress(i / f.pages * 0.95); } } finally { doc.destroy(); }
          bytes = await E.pdfFromPageImages(pages); note = 'Pages were converted to images: text is no longer selectable or searchable.';
        }
        if (bytes.length >= f.bytes.length) return [{ name: `${f.base}-original.pdf`, blob: asBlob(f.bytes), note: `Could not make this file smaller (${fmtBytes(f.bytes.length)} → ${fmtBytes(bytes.length)}), so the original is returned unchanged.${note ? ' ' + note : ''} ${mode.value === 'optimize' ? 'Try the page-image method if the PDF contains scans or large pictures.' : 'It is probably already well compressed or mostly text.'}` }];
        const saved = Math.round((1 - bytes.length / f.bytes.length) * 1000) / 10;
        return [{ name: `${f.base}-compressed.pdf`, blob: asBlob(bytes), note: `${fmtBytes(f.bytes.length)} → ${fmtBytes(bytes.length)} (${saved}% smaller).${note ? ' ' + note : ''}` }];
      },
    };
  },
});
