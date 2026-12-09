import { h, field, selectEl, button, download, dropzone, statusBox, fmtBytes, baseName } from '../ui.js';
export default (root) => {
  const msg = statusBox(), result = h('div', { 'aria-live': 'polite' }), page = selectEl([['A4', 'A4'], ['Letter', 'US Letter']], 'A4'); let busy = false;
  const dz = dropzone({ accept: '.docx,application/vnd.openxmlformats-officedocument.wordprocessingml.document', title: 'Drop a Word (.docx) file here or click to choose', hint: 'Only .docx files · converted on your device', maxBytes: 50 * 1048576, onFiles: async ([f]) => {
    if (busy) return; busy = true; msg.clear(); result.replaceChildren();
    try {
      const buf = new Uint8Array(await f.arrayBuffer()); if (!(buf[0] === 0x50 && buf[1] === 0x4b)) throw new Error(`${f.name} is not a .docx file. Old .doc files must be saved as .docx in Word first.`);
      const mammoth = (await import('mammoth')).default || (await import('mammoth')), { value: html, messages } = await mammoth.convertToHtml({ arrayBuffer: buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength) }, { styleMap: ["br[type='page'] => hr"] }).catch(() => { throw new Error('This file could not be read as a Word document. It may be damaged or password-protected.'); });
      const doc = new DOMParser().parseFromString(`<body>${html.replace(/<hr\s*\/?>/g, '<span data-pb="1"></span>')}</body>`, 'text/html'), { htmlToBlocks, blocksToPdf } = await import('../../engines/pdf-processing/docx2pdf.js'), { blocks, images } = htmlToBlocks(doc.body);
      if (!blocks.length) throw new Error('No text was found in this document.');
      const r = await blocksToPdf(blocks, { pageSize: page.value, title: baseName(f.name) }), blob = new Blob([r.bytes], { type: 'application/pdf' }), name = `${baseName(f.name)}.pdf`, notes = [];
      if (r.imagesDrawn) notes.push(`${r.imagesDrawn} image${r.imagesDrawn > 1 ? 's' : ''} included.`); if (r.imagesSkipped) notes.push(`${r.imagesSkipped} image${r.imagesSkipped > 1 ? 's' : ''} (unsupported type, e.g. EMF/GIF) could not be included.`); if (r.unsupported.length) notes.push(`Characters outside the basic Western alphabet were replaced with “?” (${r.unsupported.slice(0, 8).join(' ')}).`); if (messages.length) notes.push('Some Word formatting is not supported and was simplified.');
      if (notes.length) msg.set('warn', notes.join(' '));
      result.append(h('div', { class: 'file-row' }, h('div', { style: { flex: '1' } }, h('strong', {}, name), h('div', { class: 'hint' }, `${r.pages} page${r.pages === 1 ? '' : 's'} · ${fmtBytes(blob.size)}`)), button('Download PDF', () => download(blob, name), 'btn-primary')));
    } catch (e) { msg.set('err', e.message || 'The document could not be converted.'); } finally { busy = false; }
  } });
  root.append(h('div', { class: 'row' }, field('Page size', page)), dz, h('div', { style: { height: '1rem' } }), msg, result, h('div', { class: 'status info' }, h('span', {}, h('strong', {}, 'What to expect: '), 'this is a basic conversion that keeps text, headings, bold/italic, lists and tables (drawn as a bordered grid with equal column widths), PNG/JPEG images and manual page breaks. The PDF uses standard fonts, so your Word fonts are not embedded and characters outside the basic Western alphabet are replaced with “?”. Headers and footers, columns, text boxes, shapes, colours, exact spacing and automatic page layout are not reproduced, so complex documents will look different. For exact results use Word’s own “Save as PDF”.')), h('p', { class: 'hint' }, 'Your document is processed in your browser and never uploaded.'));
};
