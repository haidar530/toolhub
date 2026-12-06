import { h, field } from '../ui.js';
import { pdfTool, asBlob } from './_pdfTool.js';
export default (root) => pdfTool(root, {
  action: 'Remove pages',
  setup() {
    const pages = h('input', { type: 'text', placeholder: '2, 4-6' }); pages.setAttribute('aria-label', 'Pages to remove');
    return {
      nodes: [field('Pages to remove', pages, 'Use commas and ranges, for example 2, 4-6. The remaining pages keep their order.')],
      async run({ files }) { const E = await import('../../engines/pdf-processing/pdf.js'), f = files[0], idx = E.parsePageRanges(pages.value, f.pages, { keepOrder: false }); const bytes = await E.removePages(f.bytes, idx); return [{ name: `${f.base}-removed.pdf`, blob: asBlob(bytes), note: `${idx.length} page${idx.length === 1 ? '' : 's'} removed; ${f.pages - idx.length} left.` }]; },
    };
  },
});
