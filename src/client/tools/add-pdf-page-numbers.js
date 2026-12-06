import { h, field, selectEl, numberInput } from '../ui.js';
import { pdfTool, asBlob } from './_pdfTool.js';
export default (root) => pdfTool(root, {
  action: 'Add page numbers',
  setup() {
    const pos = selectEl([['bottom-center', 'Bottom centre'], ['bottom-right', 'Bottom right'], ['bottom-left', 'Bottom left'], ['top-center', 'Top centre'], ['top-right', 'Top right'], ['top-left', 'Top left']], 'bottom-center');
    const fmt = selectEl([['{n}', '1, 2, 3'], ['Page {n}', 'Page 1'], ['{n} / {total}', '1 / 10'], ['Page {n} of {total}', 'Page 1 of 10'], ['- {n} -', '- 1 -']], '{n}');
    const seq = h('input', { type: 'checkbox' }), start = numberInput(1, { min: 0, step: 1 }), size = numberInput(11, { min: 6, max: 40, step: 1 }), first = h('input', { type: 'checkbox' }), pages = h('input', { type: 'text', placeholder: 'All pages' });
    start.setAttribute('aria-label', 'First number'); size.setAttribute('aria-label', 'Font size'); pages.setAttribute('aria-label', 'Only number these pages');
    return {
      nodes: [h('div', { class: 'row' }, field('Position', pos), field('Format', fmt), field('First number', start), field('Font size (pt)', size)), h('div', { class: 'row' }, h('label', { class: 'check' }, first, 'Do not number the first page (cover)'), field('Only these pages (optional)', pages, 'Leave empty for all pages. Each page shows its own page number, so skipping the cover still labels page 2 as “2”.'), h('label', { class: 'check' }, seq, 'Start counting at the first numbered page instead (restart numbering)'))],
      async run({ files }) {
        const E = await import('../../engines/pdf-processing/pdf.js'), f = files[0]; let idx = pages.value.trim() ? E.parsePageRanges(pages.value, f.pages, { keepOrder: false }) : Array.from({ length: f.pages }, (_, i) => i); if (first.checked) idx = idx.filter((i) => i !== 0);
        if (!idx.length) throw new Error('No pages left to number.'); const s = Number(start.value); if (!Number.isFinite(s)) throw new Error('Enter a valid first number.');
        const bytes = await E.addPageNumbers(f.bytes, { position: pos.value, format: fmt.value, start: s, size: Number(size.value) || 11, pages: idx, sequential: seq.checked }); return [{ name: `${f.base}-numbered.pdf`, blob: asBlob(bytes), note: `Numbers added to ${idx.length} page${idx.length === 1 ? '' : 's'}.` }];
      },
    };
  },
});
