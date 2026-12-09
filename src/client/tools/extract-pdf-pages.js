import { h } from '../ui.js';
import { pdfTool, asBlob } from './_pdfTool.js';
import { pagePicker } from './_pagepicker.js';
export default (root) => pdfTool(root, {
  action: 'Extract selected pages',
  setup(api) {
    let picker = null; const host = h('div');
    api.onChange((files) => {
      picker?.destroy(); host.replaceChildren(); picker = null; const f = files[0]; if (!f) return;
      picker = pagePicker({ bytes: f.bytes, total: f.pages, label: 'Pages to extract', badge: (i) => { const k = picker?.pages().indexOf(i); return k >= 0 ? `#${k + 1}` : null; } });
      host.append(picker.el);
    });
    return {
      nodes: [host, h('p', { class: 'hint' }, 'Pages are copied in the order you selected them (the “#” badge shows the new page number). To keep the original order, press the thumbnails in ascending order or use a range such as 2-5.')],
      async run({ files }) {
        const E = await import('../../engines/pdf-processing/pdf.js'), f = files[0], idx = picker?.pages() || [];
        if (!idx.length) throw new Error('Select at least one page to extract.');
        const bytes = await E.extractPages(f.bytes, idx), n = await E.verifyPageCount(bytes, idx.length);
        return [{ name: `${f.base}-extracted.pdf`, blob: asBlob(bytes), note: `Verified: the new file has ${n} of ${f.pages} pages, in this order: ${idx.map((i) => i + 1).join(', ')}.` }];
      },
    };
  },
});
