import { h, field, button, copyButton, download, statusBox, dropzone, progressBar, baseName, fmtBytes } from '../ui.js';
import { fmtKind, dims } from './_compare.js';
import { decodeImage, drawTo, canvasBlob } from './_img.js';
const V = '/assets/vendor/tesseract';
/** OCR with tesseract.js (Apache-2.0). Worker, wasm core and the English model are all self-hosted; nothing is fetched from a CDN. */
export default (root) => {
  const msg = statusBox(), bar = progressBar(), stat = h('p', { class: 'hint', 'aria-live': 'polite' }), out = h('textarea', { rows: 14, 'aria-label': 'Recognised text', hidden: true });
  const actions = h('div', { class: 'actions', hidden: true }); let name = 'image', worker = null, busy = false;
  const conf = h('p', { class: 'hint' }), prev = h('div', { class: 'card', hidden: true }), reuse = { u: null };
  async function getWorker() {
    if (worker) return worker;
    const m = await import('tesseract.js/dist/tesseract.esm.min.js'), createWorker = m.createWorker || m.default?.createWorker;
    worker = await createWorker('eng', 1, { workerPath: `${V}/worker.min.js`, corePath: V, langPath: V, gzip: true, workerBlobURL: false, cacheMethod: 'none', logger: (m) => { if (m.status === 'recognizing text') { bar.set(m.progress); stat.textContent = `Recognising text… ${Math.round(m.progress * 100)}%`; } else if (m.status) stat.textContent = `${m.status[0].toUpperCase()}${m.status.slice(1)}…`; } });
    return worker;
  }
  const dz = dropzone({ accept: 'image/*', title: 'Drop an image with text here or click to choose', hint: 'English text · JPG, PNG, WebP, BMP · recognised on your device', maxBytes: 40 * 1048576, onFiles: async ([f]) => {
    if (busy) return; msg.clear(); out.hidden = actions.hidden = true; conf.textContent = ''; busy = true;
    try {
      const { bitmap, kind } = await decodeImage(f); name = baseName(f.name);
      if (reuse.u) URL.revokeObjectURL(reuse.u); reuse.u = URL.createObjectURL(f);
      prev.hidden = false; prev.replaceChildren(h('strong', { class: 'fname', title: f.name }, f.name), h('p', { class: 'hint' }, `${fmtKind(kind)} · ${dims(bitmap.width, bitmap.height)} · ${fmtBytes(f.size)}`), h('div', { class: 'checker', style: { display: 'grid', placeItems: 'center', border: '1px solid var(--border)', borderRadius: '12px', padding: '.4rem' } }, h('img', { src: reuse.u, alt: `Image being read: ${f.name}`, style: { maxWidth: '100%', maxHeight: '320px', objectFit: 'contain' } })));
      // Upscale very small images, downscale huge ones: tesseract works best at roughly 20–40 px letter height.
      const long = Math.max(bitmap.width, bitmap.height), s = long < 1000 ? Math.min(3, 1500 / long) : long > 4000 ? 4000 / long : 1;
      const cv = drawTo(bitmap, bitmap.width * s, bitmap.height * s, { bg: '#ffffff', smooth: 'high' }); bitmap.close?.();
      stat.textContent = 'Loading the text recogniser (first use downloads about 7 MB from this site)…';
      const w = await getWorker(); const { data } = await w.recognize(await canvasBlob(cv, 'image/png'));
      const text = (data.text || '').replace(/\n{3,}/g, '\n\n').trim();
      if (!text) { msg.set('warn', 'No text was found. Try a sharper, larger or higher-contrast image.'); stat.textContent = ''; return; }
      out.value = text; out.hidden = actions.hidden = false; const words = (text.match(/\S+/g) || []).length;
      stat.textContent = `${words.toLocaleString('en-US')} words · ${text.length.toLocaleString('en-US')} characters`;
      conf.textContent = `Average recognition confidence: ${Math.round(data.confidence)}%. Always proofread the result: OCR can misread characters, especially on photos, handwriting or low-contrast text.`;
    } catch (e) { msg.set('err', e.message || 'The text could not be recognised.'); stat.textContent = ''; }
    finally { busy = false; }
  } });
  actions.append(copyButton(() => out.value, 'Copy text'), button('Download .txt', () => download(new Blob([out.value], { type: 'text/plain;charset=utf-8' }), `${name}.txt`), 'btn-primary'));
  root.append(dz, h('div', { style: { height: '1rem' } }), msg, prev, bar, stat, out, conf, actions, h('p', { class: 'hint', style: { marginTop: '1rem' } }, 'English only. Your image is processed by a text-recognition engine running in your browser and is never uploaded.'));
};
