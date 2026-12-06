import { h, field, selectEl } from '../ui.js';
import { pdfTool, asBlob } from './_pdfTool.js';
export default (root) => pdfTool(root, {
  action: 'Rotate PDF',
  setup() {
    const angle = selectEl([['90', '90° clockwise'], ['180', '180°'], ['270', '90° counter-clockwise']], '90'), which = selectEl([['all', 'All pages'], ['range', 'Only the pages I enter']], 'all'), pages = h('input', { type: 'text', placeholder: '1, 3-5' }); pages.setAttribute('aria-label', 'Pages to rotate');
    const pF = field('Pages', pages); pF.hidden = true; which.addEventListener('input', () => { pF.hidden = which.value !== 'range'; });
    return {
      nodes: [h('div', { class: 'row' }, field('Rotate by', angle), field('Apply to', which)), pF, h('p', { class: 'hint' }, 'Rotation is stored in the page, so content is not re-rendered or reduced in quality. It adds to any rotation the page already has.')],
      async run({ files }) { const E = await import('../../engines/pdf-processing/pdf.js'), f = files[0], idx = which.value === 'all' ? null : E.parsePageRanges(pages.value, f.pages); const bytes = await E.rotatePdf(f.bytes, { pages: idx, by: Number(angle.value) }); return [{ name: `${f.base}-rotated.pdf`, blob: asBlob(bytes), note: `${idx ? idx.length : f.pages} page${(idx ? idx.length : f.pages) === 1 ? '' : 's'} rotated by ${angle.value}°.` }]; },
    };
  },
});
