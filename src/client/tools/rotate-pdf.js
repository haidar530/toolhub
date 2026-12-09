import { h, field, selectEl } from '../ui.js';
import { pdfTool, asBlob } from './_pdfTool.js';
import { pagePicker } from './_pagepicker.js';
export default (root) => pdfTool(root, {
  action: 'Rotate PDF',
  setup(api) {
    // Values are the clockwise rotation that is ADDED to each selected page's current rotation.
    const angle = selectEl([['90', '90° clockwise (turn right)'], ['180', '180° (upside down)'], ['270', '270° clockwise (same as 90° counter-clockwise, turn left)']], '90');
    angle.setAttribute('aria-label', 'Rotation angle');
    let picker = null; const host = h('div');
    const redraw = () => picker?.refresh();
    angle.addEventListener('input', redraw);
    api.onChange((files) => {
      picker?.destroy(); host.replaceChildren(); picker = null; const f = files[0]; if (!f) return;
      picker = pagePicker({ bytes: f.bytes, total: f.pages, label: 'Pages to rotate', rotatable: true, getAngle: () => Number(angle.value) });
      host.append(picker.el); picker.set([...Array(f.pages).keys()]);
    });
    return {
      nodes: [field('Rotate selected pages', angle, 'The angle is added to each page’s current rotation. The thumbnails show the result before you create the file.'), host, h('p', { class: 'hint' }, 'Rotation is stored in the page, so content is not re-rendered or reduced in quality.')],
      async run({ files }) {
        const E = await import('../../engines/pdf-processing/pdf.js'), f = files[0], idx = picker?.pages() || [];
        if (!idx.length) throw new Error('Select at least one page to rotate.');
        const by = Number(angle.value), bytes = await E.rotatePdf(f.bytes, { pages: idx, by });
        const rows = await E.verifyRotation(f.bytes, bytes, { pages: idx, by }); // re-read the generated file
        const sample = rows.filter((r) => idx.includes(r.page - 1)).slice(0, 4).map((r) => `page ${r.page}: ${r.from}° → ${r.to}°`).join('; ');
        return [{ name: `${f.base}-rotated.pdf`, blob: asBlob(bytes), note: `Verified in the generated file: ${idx.length} of ${f.pages} page${f.pages === 1 ? '' : 's'} rotated ${by}° clockwise (${sample}${idx.length > 4 ? '; …' : ''}). Other pages unchanged.` }];
      },
    };
  },
});
