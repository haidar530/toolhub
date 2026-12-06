import { h } from '../ui.js';
import { pdfTool, asBlob } from './_pdfTool.js';
export default (root) => pdfTool(root, {
  multiple: true, minFiles: 2, action: 'Merge PDFs', zipName: 'merged',
  setup() {
    return {
      nodes: [h('p', { class: 'hint' }, 'Files are merged in the order shown. Use the arrows to reorder them. Bookmarks and form fields of the originals are not carried over; pages keep their size and content.')],
      async run({ files, progress }) { const { mergePdfs } = await import('../../engines/pdf-processing/pdf.js'); progress(0.3); const bytes = await mergePdfs(files.map((f) => f.bytes)); progress(0.9); const total = files.reduce((n, f) => n + f.pages, 0); return [{ name: 'merged.pdf', blob: asBlob(bytes), note: `${files.length} files, ${total} pages.` }]; },
    };
  },
});
