// Shared shell for PDF tools. Files are read and processed in the browser only.
import { h, dropzone, statusBox, progressBar, urlTracker, download, button, fmtBytes, baseName, sniff, zipNames } from '../ui.js';

/**
 * cfg: { multiple, title, hint, action, engine: 'lib'|'js', minFiles, zipName, setup(api) -> { nodes, run(ctx) -> Output[] } }
 * Output: { name, blob, note?, thumb?: Blob }
 */
export function pdfTool(root, cfg) {
  const msg = statusBox(), prog = progressBar(), urls = urlTracker(); let files = [], busy = false, spec;
  const list = h('div', { class: 'file-list' }), controls = h('div', { class: 'card', hidden: true }), results = h('div', { class: 'file-list', 'aria-live': 'polite' }), extra = h('div', { class: 'actions' });
  const changeCbs = [];
  const api = { msg, get files() { return files; }, get total() { return files[0]?.pages || 0; }, onChange: (f) => changeCbs.push(f) };
  spec = cfg.setup(api); controls.append(...(spec.nodes || []));
  const runBtn = button(cfg.action || 'Process', go, 'btn-primary'); runBtn.disabled = true;

  const dz = dropzone({ accept: 'application/pdf,.pdf', multiple: !!cfg.multiple, title: cfg.title || (cfg.multiple ? 'Drop PDF files here or click to choose' : 'Drop a PDF here or click to choose'), hint: cfg.hint || 'PDF files · processed on your device, never uploaded', maxBytes: 150 * 1048576, onFiles: add });

  async function add(list0) {
    msg.clear(); if (!cfg.multiple) { files = []; clearResults(); }
    const errs = [];
    for (const f of list0) {
      try {
        const kind = await sniff(f); if (kind !== 'pdf') throw new Error(`${f.name} is not a PDF file${kind ? ` (it looks like a ${kind.toUpperCase()})` : ''}.`);
        const bytes = new Uint8Array(await f.arrayBuffer()); let pages;
        if (cfg.engine === 'js') { const { openPdfJs } = await import('./_pdf.js'); const d = await openPdfJs(bytes); pages = d.numPages; d.destroy(); }
        else { const { pageCount } = await import('../../engines/pdf-processing/pdf.js'); try { pages = await pageCount(bytes); } catch (e) { throw new Error(`${f.name}: ${e.message}`); } }
        files.push({ file: f, bytes, pages, name: f.name, base: baseName(f.name) });
      } catch (e) { errs.push(e.message); }
    }
    if (errs.length) msg.set('err', errs.join(' ')); renderFiles(); changeCbs.forEach((c) => c(files));
  }
  function renderFiles() {
    controls.hidden = !files.length; runBtn.disabled = !files.length || busy; list.replaceChildren(...files.map((f, i) => h('div', { class: 'file-row' },
      h('div', { style: { flex: '1', minWidth: '0' } }, h('strong', { style: { overflowWrap: 'anywhere' } }, f.name), h('div', { class: 'hint' }, `${f.pages} page${f.pages === 1 ? '' : 's'} · ${fmtBytes(f.file.size)}`)),
      cfg.multiple && files.length > 1 ? h('span', { class: 'actions' }, button('↑', () => move(i, -1), 'btn-secondary', { 'aria-label': `Move ${f.name} up`, disabled: i === 0 }), button('↓', () => move(i, 1), 'btn-secondary', { 'aria-label': `Move ${f.name} down`, disabled: i === files.length - 1 })) : null,
      button('Remove', () => { files.splice(i, 1); clearResults(); renderFiles(); changeCbs.forEach((c) => c(files)); }, 'btn-secondary', { 'aria-label': `Remove ${f.name}` }))));
  }
  function move(i, d) { const j = i + d; if (j < 0 || j >= files.length) return; [files[i], files[j]] = [files[j], files[i]]; clearResults(); renderFiles(); }
  function clearResults() { urls.revokeAll(); results.replaceChildren(); extra.replaceChildren(); }

  async function go() {
    if (busy) return; msg.clear(); clearResults();
    if (cfg.minFiles && files.length < cfg.minFiles) { msg.set('err', `Add at least ${cfg.minFiles} PDF files.`); return; }
    busy = true; runBtn.disabled = true; runBtn.textContent = 'Working…'; prog.set(0.02);
    try {
      const outs = await spec.run({ files, progress: (p, label) => { prog.set(p); if (label) msg.set('info', label); } }); msg.clear();
      if (!outs?.length) throw new Error('Nothing was produced.');
      for (const [oi, o] of outs.entries()) results.append(h('div', { class: 'file-row' }, o.thumb ? h('img', { src: urls.make(o.thumb), alt: '', class: 'thumb', style: { maxWidth: '90px', maxHeight: '110px', objectFit: 'contain', border: '1px solid var(--border)', borderRadius: '6px' } }) : null,
        h('div', { style: { flex: '1', minWidth: '0' } }, h('strong', { style: { overflowWrap: 'anywhere' } }, o.name), h('div', { class: 'hint' }, fmtBytes(o.blob.size)), o.note ? h('div', { class: 'status warn', style: { marginTop: '.4rem' } }, h('span', {}, o.note)) : null),
        button('Download', () => download(o.blob, o.name, { index: oi + 1, total: outs.length }), 'btn-primary', { 'aria-label': `Download ${o.name}` })));
      if (outs.length > 1) extra.append(button(`Download all (${outs.length}) as ZIP`, async () => { const { zipSync } = await import('fflate'); const f = {}, zn = zipNames(outs.map((o) => o.name)); for (const [i, o] of outs.entries()) f[zn[i]] = new Uint8Array(await o.blob.arrayBuffer()); download(new Blob([zipSync(f, { level: 0 })], { type: 'application/zip' }), `${cfg.zipName || files[0]?.base || 'pdf'}-files.zip`); }, 'btn-primary'));
      if (cfg.after) cfg.after(outs, msg);
    } catch (e) { msg.set('err', e.message || 'Something went wrong while processing the PDF.'); }
    finally { busy = false; runBtn.textContent = cfg.action || 'Process'; runBtn.disabled = !files.length; prog.set(0, false); }
  }

  root.append(dz, h('div', { style: { height: '1rem' } }), msg, list, controls, h('div', { class: 'actions', style: { margin: '1rem 0' } }, runBtn), prog, results, extra,
    h('p', { class: 'hint', style: { marginTop: '1rem' } }, 'Your PDFs stay on your device: they are read and processed by your browser and never uploaded.'));
  return api;
}
export const pdfName = (base, suffix, ext = 'pdf') => `${base}-${suffix}.${ext}`;
export const asBlob = (u8, type = 'application/pdf') => new Blob([u8], { type });
