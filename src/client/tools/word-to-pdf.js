import { h, button, download, dropzone, statusBox, fmtBytes, baseName } from '../ui.js';

const loadFont = async (file) => {
  const r = await fetch(`/fonts/${file}`);
  if (!r.ok) throw new Error(`Font file ${file} could not be loaded.`);
  return new Uint8Array(await r.arrayBuffer());
};
// GIF/BMP/WebP are not valid PDF image types: re-encode through a canvas (first frame of a GIF).
const convertImage = async (bytes, mime) => {
  const bmp = await createImageBitmap(new Blob([bytes], { type: mime })), c = document.createElement('canvas');
  c.width = bmp.width; c.height = bmp.height; c.getContext('2d').drawImage(bmp, 0, 0);
  const blob = await new Promise((res) => c.toBlob(res, 'image/png'));
  return blob ? new Uint8Array(await blob.arrayBuffer()) : null;
};
const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;

export default (root) => {
  const msg = statusBox(), result = h('div', { 'aria-live': 'polite' }); let busy = false;
  const dz = dropzone({ accept: '.docx,application/vnd.openxmlformats-officedocument.wordprocessingml.document', title: 'Drop a Word (.docx) file here or click to choose', hint: 'Only .docx files · converted on your device', maxBytes: 50 * 1048576, onFiles: async ([f]) => {
    if (busy) return; busy = true; msg.clear(); result.replaceChildren();
    try {
      const buf = new Uint8Array(await f.arrayBuffer());
      if (!(buf[0] === 0x50 && buf[1] === 0x4b)) throw new Error(`${f.name} is not a .docx file. Old .doc files must be saved as .docx in Word first.`);
      msg.set('info', 'Converting…');
      const { convertDocx } = await import('../../engines/docx-render/index.js');
      const r = await convertDocx(buf, { loadFont, convertImage, title: baseName(f.name) }).catch((e) => { throw new Error(/zip|central directory|word\/document|valid \.docx|package/i.test(e.message || '') ? 'This file could not be read as a Word document. It may be damaged or password-protected.' : (e.message || 'The document could not be converted.')); });
      const blob = new Blob([r.bytes], { type: 'application/pdf' }), name = `${baseName(f.name)}.pdf`, rep = r.report, notes = [];
      if (rep.fonts.size) notes.push(`Fonts not available in the browser were replaced by metric-compatible or similar open fonts: ${[...rep.fonts].map(([a, b]) => `${a} → ${b}`).slice(0, 8).join(', ')}.`);
      if (rep.unsupported.size) notes.push(`${plural(rep.unsupported.size, 'character')} could not be drawn and were shown as blanks (${[...rep.unsupported].slice(0, 8).join(' ')}).`);
      if (rep.imagesSkipped || rep.imageTypesSkipped.size) notes.push(`Images that could not be included: ${[...rep.imageTypesSkipped].join(', ') || rep.imagesSkipped}.`);
      for (const n of rep.notes) notes.push(n);
      msg.set(notes.length ? 'warn' : 'ok', notes.length ? notes.join(' ') : 'Converted.');
      result.append(h('div', { class: 'file-row' }, h('div', { style: { flex: '1' } }, h('strong', {}, name), h('div', { class: 'hint' }, `${plural(r.pages, 'page')} · ${fmtBytes(blob.size)}`)), button('Download PDF', () => download(blob, name), 'btn-primary')));
    } catch (e) { msg.set('err', e.message || 'The document could not be converted.'); } finally { busy = false; }
  } });
  root.append(dz, h('div', { style: { height: '1rem' } }), msg, result, h('div', { class: 'status info' }, h('span', {}, h('strong', {}, 'What to expect: '), 'the converter reads the document’s own layout (page size, margins, fonts, colours, spacing, tables, columns, headers, footers, page numbers, images) and draws it with embedded open-licence fonts, so the text stays selectable and non-Latin scripts work. It is not Microsoft Word: pages can break in slightly different places, fonts that are not bundled are substituted, and shapes, charts, equations and text-effects are simplified or left out. Notes above list what was changed in your file. For a guaranteed match use Word’s own “Save as PDF”.')), h('p', { class: 'hint' }, 'Your document is processed in your browser and never uploaded.'));
};
