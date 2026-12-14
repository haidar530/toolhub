// Shared shell + helpers for image tools. Everything runs in the browser; files are never uploaded.
import { compareView, fmtKind, dims } from './_compare.js';
import { h, dropzone, statusBox, urlTracker, download, button, fmtBytes, pct, baseName, sniff, zipNames } from '../ui.js';

export const MIME = { jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', webp: 'image/webp' };
export const EXT = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' };
export const DECODABLE = ['jpeg', 'png', 'webp', 'gif', 'bmp', 'avif', 'svg'];
const MAX_PIXELS = 120e6;

export const debounce = (fn, ms = 200) => { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); }; };

export function makeCanvas(w, hh) { const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(hh)); return c; }

/** Draw a bitmap into a new canvas of size w×h. bg fills first (needed for JPEG, which has no alpha). */
export function drawTo(bitmap, w, hh, { bg = null, smooth = 'high', sx = 0, sy = 0, sw = bitmap.width, sh = bitmap.height } = {}) {
  const c = makeCanvas(w, hh), ctx = c.getContext('2d');
  if (bg) { ctx.fillStyle = bg; ctx.fillRect(0, 0, c.width, c.height); }
  ctx.imageSmoothingEnabled = smooth !== false; if (smooth) ctx.imageSmoothingQuality = smooth;
  ctx.drawImage(bitmap, sx, sy, sw, sh, 0, 0, c.width, c.height);
  return c;
}
export function canvasBlob(canvas, mime = 'image/png', quality) {
  return new Promise((res, rej) => canvas.toBlob((b) => {
    if (!b) return rej(new Error('The browser could not encode this image (it may be too large).'));
    if (b.type !== mime) return rej(new Error(`Your browser cannot create ${mime.replace('image/', '').toUpperCase()} files. Try a current version of Chrome, Edge or Firefox.`));
    res(b);
  }, mime, quality));
}

/** Decode a File to an ImageBitmap with friendly errors. EXIF orientation is applied by the browser. */
export async function decodeImage(file) {
  const kind = await sniff(file);
  if (kind === 'heic') throw new Error(`${file.name} is a HEIC/HEIF photo. Use the HEIC to JPG or HEIC to PNG tool to convert it first.`);
  if (kind === 'pdf') throw new Error(`${file.name} is a PDF, not an image. Use the PDF tools instead.`);
  if (!DECODABLE.includes(kind)) throw new Error(`${file.name} is not a supported image (use JPG, PNG, WebP, GIF, BMP or AVIF).`);
  let bmp;
  try { bmp = await createImageBitmap(file); } catch { throw new Error(`${file.name} could not be decoded. The file may be damaged or in an unsupported variant.`); }
  if (bmp.width * bmp.height > MAX_PIXELS) { bmp.close?.(); throw new Error(`${file.name} is very large (${bmp.width}×${bmp.height}). Images above about 120 megapixels may crash the browser, so please shrink it first.`); }
  return { bitmap: bmp, kind };
}

/** Does the bitmap have any non-opaque pixel? (samples a downscaled copy) */
export function hasAlpha(bitmap) {
  const s = Math.min(1, 256 / Math.max(bitmap.width, bitmap.height)), c = drawTo(bitmap, bitmap.width * s, bitmap.height * s), d = c.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, c.width, c.height).data;
  for (let i = 3; i < d.length; i += 4) if (d[i] < 250) return true; return false;
}

/**
 * Shared single/multi-file image tool.
 * cfg: { accept, multiple, title, hint, maxFiles, setup(api) -> { nodes:[...], run(ctx) -> {blob,name,note?,width?,height?} , preview?:boolean } }
 * ctx: { bitmap, width, height, file, kind, base, hasAlpha() }
 */
export function imageTool(root, cfg) {
  const msg = statusBox(), urls = urlTracker(), maxFiles = cfg.maxFiles || (cfg.multiple ? 50 : 1);
  let items = [], token = 0, spec;
  const list = h('div', { class: 'file-list', 'aria-live': 'polite' }), summary = h('div', { class: 'actions' }), controls = h('div', { class: 'card', hidden: true });
  const api = { rerun: debounce(() => runAll(), 180), msg, get items() { return items; } };
  spec = cfg.setup(api);
  controls.append(...(spec.nodes || []));
  const dz = dropzone({ accept: cfg.accept || 'image/*', multiple: !!cfg.multiple, title: cfg.title || (cfg.multiple ? 'Drop images here or click to choose' : 'Drop an image here or click to choose'), hint: cfg.hint || 'JPG, PNG, WebP, GIF, BMP or AVIF · processed on your device', maxBytes: 60 * 1048576, onFiles: addFiles });

  async function addFiles(files) {
    msg.clear();
    if (!cfg.multiple) reset(false);
    const room = maxFiles - items.length;
    if (files.length > room) { msg.set('warn', `Only ${maxFiles} image${maxFiles > 1 ? 's' : ''} can be processed at once; the extra files were skipped.`); files = files.slice(0, Math.max(0, room)); }
    const errs = [];
    for (const f of files) {
      try { const { bitmap, kind } = await (cfg.decode || decodeImage)(f); const it = { file: f, bitmap, kind, width: bitmap.width, height: bitmap.height, base: baseName(f.name), row: h('div', { class: 'file-row' }), result: null, _alpha: null }; it.hasAlpha = () => (it._alpha ??= hasAlpha(bitmap)); items.push(it); list.append(it.row); }
      catch (e) { errs.push(e.message); }
    }
    if (errs.length) msg.set('err', errs.join(' '));
    controls.hidden = !items.length; if (cfg.onLoad) cfg.onLoad(items, api); spec.onLoad?.(items, api);
    await runAll();
  }

  function reset(clearMsg = true) {
    token++; items.forEach((i) => i.bitmap.close?.()); items = []; list.replaceChildren(); summary.replaceChildren(); urls.revokeAll(); controls.hidden = true; if (clearMsg) msg.clear(); if (cfg.onReset) cfg.onReset();
  }

  async function runAll() {
    if (!items.length) return;
    const my = ++token; summary.replaceChildren();
    for (const it of items) {
      if (my !== token) return;
      it.row.replaceChildren(h('span', { class: 'hint' }, `${it.file.name} – processing…`));
      try {
        const res = await spec.run({ bitmap: it.bitmap, width: it.width, height: it.height, file: it.file, kind: it.kind, base: it.base, hasAlpha: it.hasAlpha, index: items.indexOf(it), count: items.length });
        if (my !== token) return;
        if (it.result?.url) urls.revoke(it.result.url);
        it.result = { ...res, url: res.previewBlob ? urls.make(res.previewBlob) : res.blob && res.preview !== false ? urls.make(res.blob) : null }; renderRow(it);
      } catch (e) { if (my !== token) return; it.result = null; it.row.replaceChildren(h('div', { class: 'status err', role: 'alert' }, h('span', {}, h('strong', {}, `${it.file.name}: `), e.message || 'Could not process this image.'))); }
    }
    if (my !== token) return;
    const done = items.filter((i) => i.result);
    if (done.length > 1) summary.append(button(`Download all (${done.length}) as ZIP`, () => zipAll(done), 'btn-primary'));
    summary.append(button(cfg.multiple ? 'Clear all' : 'Choose another image', () => reset(), 'btn-secondary'));
  }

  function removeItem(it) {
    token++; it.bitmap.close?.(); if (it.origUrl) urls.revoke(it.origUrl); if (it.result?.url) urls.revoke(it.result.url);
    items = items.filter((x) => x !== it); it.row.remove();
    if (!items.length) { reset(); return; }
    runAll();
  }

  function renderRow(it) {
    const r = it.result, saved = pct(it.file.size, r.blob.size);
    const stats = [`${fmtBytes(it.file.size)} → ${fmtBytes(r.blob.size)}`, r.width ? `${r.width}×${r.height}px` : null, cfg.showSaving !== false ? (saved > 0 ? `${saved}% smaller` : saved < 0 ? `${Math.abs(saved)}% larger` : 'same size') : null].filter(Boolean).join(' · ');
    const orig = `${fmtKind(it.kind)} · ${dims(it.width, it.height)} · ${fmtBytes(it.file.size)}`;
    const resInfo = `${fmtKind(null, r.blob.type)} · ${dims(r.width || it.width, r.height || it.height)} · ${fmtBytes(r.blob.size)}`;
    it.origUrl ??= urls.make(it.file);
    const view = cfg.compare === false || !r.url ? (r.url ? h('img', { src: r.url, alt: `Result preview for ${it.file.name}`, class: 'thumb', style: { maxWidth: '100%', maxHeight: '320px', objectFit: 'contain' } }) : null)
      : compareView({ beforeUrl: it.origUrl, afterUrl: r.url, beforeInfo: orig, afterInfo: resInfo, alt: `of ${it.file.name}`, beforeSize: { w: it.width, h: it.height }, afterSize: { w: r.width || it.width, h: r.height || it.height }, slide: cfg.slide !== false });
    const acts = h('div', { class: 'actions' }, button('Download', () => download(r.blob, r.name, (() => { const d = items.filter((x) => x.result); return { index: d.indexOf(it) + 1, total: d.length }; })()), 'btn-primary', { 'aria-label': `Download ${r.name}` }),
      cfg.multiple ? button('Remove', () => removeItem(it), 'btn-secondary', { 'aria-label': `Remove ${it.file.name}` }) : button('Replace image', () => dz.zone.click(), 'btn-secondary'));
    it.row.className = 'file-row img-card card';
    it.row.replaceChildren(
      h('div', { class: 'img-head' }, h('div', { class: 'img-title' }, h('strong', { class: 'fname', title: r.name }, r.name), h('span', { class: 'hint fname', title: it.file.name }, `Original: ${it.file.name}`)), acts),
      view,
      h('div', { class: 'img-stats' }, h('div', { class: 'hint' }, stats), r.note ? h('div', { class: 'status warn' }, h('span', {}, r.note)) : null));
  }

  async function zipAll(done) {
    const { zipSync } = await import('fflate'); const files = {};
    const names = zipNames(done.map((it) => it.result.name));
    for (const [i, it] of done.entries()) files[names[i]] = new Uint8Array(await it.result.blob.arrayBuffer());
    download(new Blob([zipSync(files, { level: 0 })], { type: 'application/zip' }), `${cfg.zipName || 'images'}.zip`);
  }

  root.append(dz, h('div', { style: { height: '1rem' } }), msg, controls, h('div', { style: { height: '.5rem' } }), list, summary,
    h('p', { class: 'hint', style: { marginTop: '1rem' } }, 'Your images stay on your device: they are read and processed by your browser and never uploaded.'));
  return { api, reset, get items() { return items; } };
}

/** Output format helper: select value 'same' | 'jpg' | 'png' | 'webp'. */
export function pickFormat(sel, ctx) {
  let t = sel; if (t === 'same') t = ctx.kind === 'jpeg' ? 'jpg' : ctx.kind === 'webp' ? 'webp' : 'png';
  return { type: t, mime: MIME[t], ext: EXT[MIME[t]] };
}
export const FORMAT_OPTIONS = [['same', 'Same as original (PNG for other types)'], ['jpg', 'JPG'], ['png', 'PNG'], ['webp', 'WebP']];
export const hexOf = (el) => el.value;
