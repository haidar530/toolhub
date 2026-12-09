import { h, field, selectEl, numberInput } from '../ui.js';
import { pdfTool } from './_pdfTool.js';
import { canvasBlob } from './_img.js';
/** PDF pages → images. type: 'jpg' | 'png' */
export function pdfToImageTool(root, { type }) {
  const mime = type === 'jpg' ? 'image/jpeg' : 'image/png';
  return pdfTool(root, {
    engine: 'js', action: `Convert to ${type.toUpperCase()}`, zipName: `pages-${type}`,
    setup() {
      const dpi = selectEl([['72', '72 DPI (small, screen preview)'], ['150', '150 DPI (good for screens and documents)'], ['200', '200 DPI'], ['300', '300 DPI (print quality)']], '150'), pages = h('input', { type: 'text', placeholder: 'All pages' }), q = h('input', { type: 'range', min: 50, max: 100, value: 90, 'aria-label': 'JPG quality', 'data-unit': '%' });
      pages.setAttribute('aria-label', 'Pages to convert');
      return {
        nodes: [h('div', { class: 'row' }, field('Resolution', dpi), field('Pages (optional)', pages, 'Leave empty for all pages, or enter e.g. 1-3, 7.'), type === 'jpg' ? field('Quality', q) : null), h('p', { class: 'hint' }, 'Each page is drawn by your browser on a white background. Very large pages are scaled down automatically to avoid running out of memory.')],
        async run({ files, progress }) {
          const f = files[0], E = await import('../../engines/pdf-processing/pdf.js'), { openPdfJs, renderPage } = await import('./_pdf.js'), idx = pages.value.trim() ? E.parsePageRanges(pages.value, f.pages, { keepOrder: false }) : Array.from({ length: f.pages }, (_, i) => i);
          if (idx.length > 200) throw new Error('Please convert at most 200 pages at a time.'); const doc = await openPdfJs(f.bytes), out = []; let k = 0;
          try {
            for (const i of idx) {
              const { canvas, scale } = await renderPage(doc, i + 1, Number(dpi.value) / 72, { background: '#ffffff' }); const blob = await canvasBlob(canvas, mime, type === 'jpg' ? Number(q.value) / 100 : undefined);
              const thumb = await (async () => { const t = document.createElement('canvas'), s = 140 / canvas.width; t.width = 140; t.height = Math.max(1, Math.round(canvas.height * s)); t.getContext('2d').drawImage(canvas, 0, 0, t.width, t.height); return canvasBlob(t, 'image/png'); })();
              out.push({ name: `${f.base}-page-${String(i + 1).padStart(String(f.pages).length, '0')}.${type}`, blob, thumb, note: Math.abs(scale - Number(dpi.value) / 72) > 0.01 ? `Scaled down to fit the browser’s memory limit (about ${Math.round(scale * 72)} DPI).` : '' }); canvas.width = canvas.height = 0; progress(++k / idx.length);
            }
          } finally { doc.destroy(); }
          return out;
        },
      };
    },
  });
}
