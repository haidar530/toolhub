import { h, field } from '../ui.js';
import { pdfTool, asBlob } from './_pdfTool.js';
export default (root) => pdfTool(root, {
  action: 'Extract pages',
  setup(api) {
    const pages = h('input', { type: 'text', value: '1', placeholder: '1-3, 5, 8-' }); pages.setAttribute('aria-label', 'Pages to extract');
    return {
      nodes: [field('Pages to extract', pages, 'Use commas and ranges, for example 1-3, 5, 8-. “last” means the final page. Pages are copied in the order you type them.')],
      async run({ files }) { const E = await import('../../engines/pdf-processing/pdf.js'), f = files[0], idx = E.parsePageRanges(pages.value, f.pages); const bytes = await E.extractPages(f.bytes, idx); return [{ name: `${f.base}-extracted.pdf`, blob: asBlob(bytes), note: `${idx.length} of ${f.pages} pages kept.` }]; },
    };
  },
});
