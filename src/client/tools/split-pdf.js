import { h, field, selectEl, numberInput } from '../ui.js';
import { pdfTool, asBlob } from './_pdfTool.js';
export default (root) => pdfTool(root, {
  action: 'Split PDF',
  setup(api) {
    const mode = selectEl([['ranges', 'By page ranges (one file per range)'], ['every', 'Every N pages'], ['each', 'Every page as its own file']], 'ranges'), ranges = h('input', { type: 'text', value: '1-3, 4-6', placeholder: '1-3, 4-6, 7' }), n = numberInput(2, { min: 1, step: 1 });
    ranges.setAttribute('aria-label', 'Page ranges'); n.setAttribute('aria-label', 'Pages per file');
    const rF = field('Ranges (comma-separated, each becomes one file)', ranges, 'Example: 1-3, 4-6, 9 creates three files.'), nF = field('Pages per file', n); nF.hidden = true;
    mode.addEventListener('input', () => { rF.hidden = mode.value !== 'ranges'; nF.hidden = mode.value !== 'every'; });
    return {
      nodes: [field('Split mode', mode), rF, nF],
      async run({ files, progress }) {
        const E = await import('../../engines/pdf-processing/pdf.js'), f = files[0]; let groups;
        if (mode.value === 'ranges') groups = E.parseRangeGroups(ranges.value, f.pages); else if (mode.value === 'every') groups = E.everyN(f.pages, Number(n.value)); else groups = E.everyN(f.pages, 1);
        if (groups.length > 300) throw new Error('That would create more than 300 files. Choose larger groups.');
        const out = []; let i = 0; for (const g of groups) { const [one] = await E.splitPdf(f.bytes, [g]); i++; progress(i / groups.length); out.push({ name: `${f.base}-${mode.value === 'ranges' ? 'pages-' + g.label.replace(/\s+/g, '') : g.label}.pdf`, blob: asBlob(one.bytes), note: `${g.pages.length} page${g.pages.length === 1 ? '' : 's'}.` }); }
        return out;
      },
    };
  },
});
