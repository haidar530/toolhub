import { h, field, button, copyButton, download, statusBox, dropzone, sniff, baseName } from '../ui.js';
import { pageText, itemsToLines } from '../../engines/pdf-processing/text.js';
export default (root) => {
  const msg = statusBox(); const out = h('textarea', { rows: 16, readonly: true, 'aria-label': 'Extracted text', hidden: true }), stats = h('p', { class: 'hint' }), actions = h('div', { class: 'actions', hidden: true }); let name = 'document';
  const sep = h('input', { type: 'checkbox', checked: true }); const sepL = h('label', { class: 'check', hidden: true }, sep, 'Add a “--- Page n ---” marker between pages');
  let pages = []; const render = () => { out.value = pages.map((t, i) => (sep.checked && pages.length > 1 ? `--- Page ${i + 1} ---\n` : '') + t).join('\n\n').trim(); };
  sep.addEventListener('input', render);
  const dz = dropzone({ accept: 'application/pdf,.pdf', title: 'Drop a PDF here or click to choose', hint: 'Text is read on your device · scanned PDFs need OCR', maxBytes: 150 * 1048576, onFiles: async ([f]) => {
    msg.clear(); out.hidden = actions.hidden = sepL.hidden = true; stats.textContent = '';
    if ((await sniff(f)) !== 'pdf') { msg.set('err', `${f.name} is not a PDF file.`); return; }
    try {
      const { openPdfJs } = await import('./_pdf.js'), doc = await openPdfJs(new Uint8Array(await f.arrayBuffer())); pages = []; name = baseName(f.name);
      for (let i = 1; i <= doc.numPages; i++) { const tc = await (await doc.getPage(i)).getTextContent(); pages.push(pageText(tc.items)); stats.textContent = `Reading page ${i} of ${doc.numPages}…`; }
      const chars = pages.join('').replace(/\s/g, '').length; doc.destroy();
      if (!chars) { msg.set('warn', 'No text was found. This PDF probably contains scanned images rather than real text. Try the Image to Text (OCR) tool on the pages instead.'); stats.textContent = ''; return; }
      render(); out.hidden = actions.hidden = false; sepL.hidden = pages.length < 2; const words = (pages.join(' ').match(/\S+/g) || []).length; stats.textContent = `${pages.length} page${pages.length === 1 ? '' : 's'} · ${words.toLocaleString('en-US')} words · ${chars.toLocaleString('en-US')} characters`;
      const empty = pages.map((t, i) => (t.trim() ? 0 : i + 1)).filter(Boolean); if (empty.length) msg.set('warn', `No text on page${empty.length > 1 ? 's' : ''} ${empty.slice(0, 10).join(', ')}${empty.length > 10 ? '…' : ''} (probably images).`);
    } catch (e) { msg.set('err', e.message || 'The PDF could not be read.'); }
  } });
  actions.append(copyButton(() => out.value, 'Copy text'), button('Download .txt', () => download(new Blob([out.value], { type: 'text/plain;charset=utf-8' }), `${name}.txt`), 'btn-primary'));
  root.append(dz, h('div', { style: { height: '1rem' } }), msg, stats, sepL, out, actions, h('p', { class: 'hint', style: { marginTop: '1rem' } }, 'The text is read directly from the PDF. Reading order and line breaks are reconstructed from positions, so multi-column layouts and tables may come out mixed. Your file is never uploaded.'));
};
