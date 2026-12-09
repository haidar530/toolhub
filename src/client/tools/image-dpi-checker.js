import { h, field, numberInput, button, download, dropzone, statusBox, fmtBytes, baseName, sniff } from '../ui.js';
import { inspectImage, setJpegDpi, setPngDpi, isJpeg } from '../../engines/image-processing/meta.js';
export default (root) => {
  const msg = statusBox(), out = h('div', { 'aria-live': 'polite' });
  const dz = dropzone({ accept: 'image/jpeg,image/png,.jpg,.jpeg,.png', title: 'Drop a JPG or PNG here or click to choose', hint: 'The file is read on your device · nothing is uploaded', maxBytes: 100 * 1048576, onFiles: async ([file]) => {
    msg.clear(); out.replaceChildren();
    const kind = await sniff(file); if (kind !== 'jpeg' && kind !== 'png') { msg.set('err', kind ? `This is a ${kind.toUpperCase()} file. DPI can only be read from JPG and PNG here.` : 'This does not look like a JPG or PNG image.'); return; }
    let bytes, info; try { bytes = new Uint8Array(await file.arrayBuffer()); info = inspectImage(bytes); } catch (e) { msg.set('err', `This file could not be read: ${e.message}`); return; }
    const row = (k, v) => h('tr', {}, h('th', { scope: 'row' }, k), h('td', {}, v)), inch = (px, d) => (px / d).toFixed(2), cm = (px, d) => ((px / d) * 2.54).toFixed(1);
    const rows = [row('File', `${file.name} (${fmtBytes(file.size)})`), row('Format', info.format), row('Pixel size', `${info.width} × ${info.height} px (${((info.width * info.height) / 1e6).toFixed(2)} megapixels)`)];
    if (info.dpi) rows.push(row('Stored DPI', `${info.dpi.x} × ${info.dpi.y} (${info.dpiSource} header)`), row('Print size at stored DPI', `${inch(info.width, info.dpi.x)} × ${inch(info.height, info.dpi.y)} in  (${cm(info.width, info.dpi.x)} × ${cm(info.height, info.dpi.y)} cm)`));
    else rows.push(row('Stored DPI', info.aspectOnly ? 'Only a pixel aspect ratio is stored (no DPI)' : 'Not stored in this file'));
    for (const d of [72, 150, 300]) rows.push(row(`Print size at ${d} DPI`, `${inch(info.width, d)} × ${inch(info.height, d)} in  (${cm(info.width, d)} × ${cm(info.height, d)} cm)`));
    const target = numberInput(300, { min: 1, max: 2400, step: 1 }); target.setAttribute('aria-label', 'New DPI value');
    if (out._u) URL.revokeObjectURL(out._u); out._u = URL.createObjectURL(file);
    out.append(h('div', { class: 'checker', style: { display: 'grid', placeItems: 'center', border: '1px solid var(--border)', borderRadius: '12px', padding: '.4rem', marginBottom: '.75rem' } }, h('img', { src: out._u, alt: `Preview of ${file.name}`, style: { maxWidth: '100%', maxHeight: '260px', objectFit: 'contain' } })), h('div', { class: 'table-wrap' }, h('table', { class: 'data' }, h('tbody', {}, rows))),
      h('p', { class: 'hint' }, 'DPI is only a label that tells printers how large to print the pixels. It does not change how sharp the image is on screen. The real quality of a print depends on the pixel size: more pixels allow a larger sharp print.'),
      h('div', { class: 'card' }, h('h2', { style: { fontSize: '1.05rem' } }, 'Change the DPI value'), h('div', { class: 'row', style: { alignItems: 'end' } }, field('New DPI', target), button('Download with new DPI', () => {
        const v = Math.round(Number(target.value)); if (!(v >= 1 && v <= 65535)) { msg.set('err', 'Enter a DPI between 1 and 65535.'); return; } msg.clear();
        const fixed = isJpeg(bytes) ? setJpegDpi(bytes, v) : setPngDpi(bytes, v); download(new Blob([fixed], { type: isJpeg(bytes) ? 'image/jpeg' : 'image/png' }), `${baseName(file.name)}-${v}dpi.${isJpeg(bytes) ? 'jpg' : 'png'}`);
      }, 'btn-primary')), h('p', { class: 'hint' }, 'Only the DPI label in the file header is changed. Pixels are not resampled or re-compressed, so image quality and pixel size stay exactly the same.')));
  } });
  root.append(dz, h('div', { style: { height: '1rem' } }), msg, out);
};
