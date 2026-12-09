import { h } from '../ui.js';
import { pdfTool, asBlob } from './_pdfTool.js';
import { pagePicker } from './_pagepicker.js';
export default (root) => pdfTool(root, {
  action: 'Remove selected pages',
  setup(api) {
    let picker = null; const host = h('div'), info = h('p', { class: 'hint', 'aria-live': 'polite' });
    api.onChange((files) => {
      picker?.destroy(); host.replaceChildren(); picker = null; const f = files[0]; if (!f) return;
      picker = pagePicker({ bytes: f.bytes, total: f.pages, label: 'Pages to remove', badge: (i) => (picker?.pages().includes(i) ? 'Remove' : null), onChange: (p) => { info.textContent = p.length ? `${f.pages - p.length} page${f.pages - p.length === 1 ? '' : 's'} will remain.` : ''; } });
      host.append(picker.el);
    });
    return {
      nodes: [host, info],
      async run({ files }) {
        const E = await import('../../engines/pdf-processing/pdf.js'), f = files[0], idx = [...(picker?.pages() || [])].sort((a, b) => a - b);
        if (!idx.length) throw new Error('Select at least one page to remove.');
        if (idx.length >= f.pages) throw new Error('You cannot remove every page. Keep at least one page.');
        const bytes = await E.removePages(f.bytes, idx); const n = await E.verifyPageCount(bytes, f.pages - idx.length);
        return [{ name: `${f.base}-removed.pdf`, blob: asBlob(bytes), note: `Verified: ${idx.length} page${idx.length === 1 ? '' : 's'} removed (${idx.map((i) => i + 1).join(', ')}); the new file has ${n} page${n === 1 ? '' : 's'} in their original order.` }];
      },
    };
  },
});
