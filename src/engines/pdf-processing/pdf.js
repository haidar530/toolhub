// Pure PDF operations built on pdf-lib. All functions take/return Uint8Array and work in Node and browsers.
import { PDFDocument, StandardFonts, degrees, rgb } from 'pdf-lib';

export const PAGE_SIZES = { A4: [595.28, 841.89], Letter: [612, 792], Legal: [612, 1008], A5: [419.53, 595.28] };

/** Parse "1-3, 5, 8-" into ordered unique 0-based indices. Keeps the user's order. Throws friendly errors. */
export function parsePageRanges(input, total, { keepOrder = true } = {}) {
  const s = String(input || '').trim().toLowerCase();
  if (!s) throw new Error('Enter the pages you want, for example 1-3, 5, 8-10.');
  const out = [], seen = new Set();
  for (const raw of s.split(',')) {
    const t = raw.trim().replace(/\s+/g, ''); if (!t) continue;
    let a, b; const num = (x) => (x === 'last' || x === 'end' ? total : /^\d+$/.test(x) ? parseInt(x, 10) : NaN);
    if (t.includes('-')) { const [l, r] = t.split('-'); a = l === '' ? 1 : num(l); b = r === '' ? total : num(r); } else { a = b = num(t); }
    if (!Number.isFinite(a) || !Number.isFinite(b)) throw new Error(`“${raw.trim()}” is not a valid page or range.`);
    if (a < 1 || b < 1 || a > total || b > total) throw new Error(`Page ${a > total || a < 1 ? a : b} does not exist: this PDF has ${total} page${total === 1 ? '' : 's'}.`);
    if (a > b) throw new Error(`The range “${raw.trim()}” runs backwards. Write it as ${b}-${a}.`);
    for (let p = a; p <= b; p++) if (!seen.has(p)) { seen.add(p); out.push(p - 1); }
  }
  if (!out.length) throw new Error('No pages selected.');
  return keepOrder ? out : out.sort((x, y) => x - y);
}

/** Split a range string into groups (one output file per comma-separated part). */
export function parseRangeGroups(input, total) {
  const parts = String(input || '').split(',').map((x) => x.trim()).filter(Boolean); if (!parts.length) throw new Error('Enter the pages for each file, for example 1-3, 4-6.');
  return parts.map((p) => ({ label: p, pages: parsePageRanges(p, total) }));
}

export async function loadPdf(bytes) {
  try { return await PDFDocument.load(bytes, { updateMetadata: false }); }
  catch (e) { if (/encrypt/i.test(e.message)) throw new Error('This PDF is password-protected. Remove the password first (open it in a PDF viewer and save an unprotected copy), then try again.'); throw new Error('This file could not be read as a PDF. It may be damaged or not a real PDF.'); }
}
export async function pageCount(bytes) { return (await loadPdf(bytes)).getPageCount(); }

export async function mergePdfs(list) {
  if (list.length < 2) throw new Error('Add at least two PDF files to merge.');
  const out = await PDFDocument.create();
  for (const b of list) { const src = await loadPdf(b); const pages = await out.copyPages(src, src.getPageIndices()); pages.forEach((p) => out.addPage(p)); }
  return out.save();
}
export async function extractPages(bytes, indices) {
  const src = await loadPdf(bytes), out = await PDFDocument.create(); const pages = await out.copyPages(src, indices); pages.forEach((p) => out.addPage(p)); return out.save();
}
export async function removePages(bytes, indices) {
  const src = await loadPdf(bytes), total = src.getPageCount(), drop = new Set(indices), keep = []; for (let i = 0; i < total; i++) if (!drop.has(i)) keep.push(i);
  if (!keep.length) throw new Error('You cannot remove every page. Keep at least one page.'); return extractPages(bytes, keep);
}
export async function splitPdf(bytes, groups) { const files = []; for (const g of groups) files.push({ label: g.label, pages: g.pages, bytes: await extractPages(bytes, g.pages) }); return files; }
export const everyN = (total, n) => { n = Math.max(1, Math.floor(n)); const g = []; for (let i = 0; i < total; i += n) { const pages = []; for (let k = i; k < Math.min(total, i + n); k++) pages.push(k); g.push({ label: n === 1 ? `page-${i + 1}` : `pages-${i + 1}-${pages[pages.length - 1] + 1}`, pages }); } return g; };

export async function rotatePdf(bytes, { pages = null, by = 90 } = {}) {
  const doc = await loadPdf(bytes), n = doc.getPageCount(), idx = pages || doc.getPageIndices();
  for (const i of idx) { const p = doc.getPage(i); p.setRotation(degrees((((p.getRotation().angle + by) % 360) + 360) % 360)); }
  return doc.save();
}

/** Re-reads rotated output and checks every page: selected pages must equal old+by, others must be unchanged. Returns per-page { from, to }. */
export async function verifyRotation(origBytes, newBytes, { pages = null, by = 90 } = {}) {
  const a = await loadPdf(origBytes), b = await loadPdf(newBytes);
  if (a.getPageCount() !== b.getPageCount()) throw new Error(`Verification failed: the output has ${b.getPageCount()} pages but the original has ${a.getPageCount()}.`);
  const sel = new Set(pages || a.getPageIndices()), rows = [];
  for (let i = 0; i < a.getPageCount(); i++) {
    const from = ((a.getPage(i).getRotation().angle % 360) + 360) % 360, want = sel.has(i) ? (from + by) % 360 : from, got = ((b.getPage(i).getRotation().angle % 360) + 360) % 360;
    if (got !== want) throw new Error(`Verification failed on page ${i + 1}: expected ${want}° but the file contains ${got}°.`);
    rows.push({ page: i + 1, from, to: got });
  }
  return rows;
}
/** Counts pages of a generated PDF and throws if it is not what was requested. */
export async function verifyPageCount(bytes, expected) { const n = (await loadPdf(bytes)).getPageCount(); if (n !== expected) throw new Error(`Verification failed: expected ${expected} pages but the output has ${n}.`); return n; }

/** Map a point in the *visual* page (origin bottom-left of the page as displayed) to unrotated page space. */
export function visualToPage(vx, vy, W, H, rot) {
  switch (((rot % 360) + 360) % 360) { case 90: return { x: W - vy, y: vx, angle: -90 }; case 180: return { x: W - vx, y: H - vy, angle: 180 }; case 270: return { x: vy, y: H - vx, angle: 90 }; default: return { x: vx, y: vy, angle: 0 }; }
}
export const visualSize = (W, H, rot) => (rot % 180 === 90 ? { vw: H, vh: W } : { vw: W, vh: H });

/** Validate the numbering range. from/to are 1-based physical pages; returns { idx (0-based), from, to, start, last } or throws a readable Error. */
export function resolveNumbering({ from, to, start, pageCount }) {
  const intOf = (v, what) => { const t = String(v ?? '').trim(); if (!/^-?\d+$/.test(t)) throw new Error(`${what} must be a whole number.`); return Number(t); };
  const f = intOf(from, 'Start page'), t = intOf(to, 'End page'), s = intOf(start, 'Starting page number');
  if (f < 1 || f > pageCount) throw new Error(`Start page must be between 1 and ${pageCount}.`);
  if (t < 1 || t > pageCount) throw new Error(`End page must be between 1 and ${pageCount}.`);
  if (t < f) throw new Error('End page cannot be before the start page.');
  if (s < 0 || s > 999999) throw new Error('Starting page number must be between 0 and 999999.');
  return { from: f, to: t, start: s, last: s + (t - f), idx: Array.from({ length: t - f + 1 }, (_, k) => f - 1 + k) };
}

export async function addPageNumbers(bytes, { position = 'bottom-center', format = '{n}', start = 1, size = 11, margin = 28, pages = null, color = [0.15, 0.15, 0.15], sequential = false, total = null } = {}) {
  // sequential=false: label = physical page index + start - 1; true: count only the numbered pages, first numbered page shows `start`.
  // {total} = the last number shown when sequential, else the page count (override with `total`).
  const doc = await loadPdf(bytes), font = await doc.embedFont(StandardFonts.Helvetica), pc = doc.getPageCount(), idx = pages || doc.getPageIndices(); let counter = start;
  const totalLabel = total ?? (sequential ? start + idx.length - 1 : pc);
  for (const i of idx) {
    const page = doc.getPage(i), { width: W, height: H } = page.getSize(), rot = page.getRotation().angle, { vw, vh } = visualSize(W, H, rot);
    const label = format.replace(/\{n\}/g, String(sequential ? counter : i + start)).replace(/\{total\}/g, String(totalLabel)); counter++;
    const tw = font.widthOfTextAtSize(label, size), [v, hz] = position.split('-');
    const vx = hz === 'left' ? margin : hz === 'right' ? vw - margin - tw : (vw - tw) / 2, vy = v === 'top' ? vh - margin - size * 0.75 : margin;
    const m = visualToPage(vx, vy, W, H, rot);
    page.drawText(label, { x: m.x, y: m.y, size, font, color: rgb(...color), rotate: degrees(m.angle) });
  }
  return doc.save();
}

/** One page of the result, produced by the same code as the download (so the preview cannot drift from it). pageIndex is 0-based. */
export async function previewNumberedPage(bytes, pageIndex, opts, numbering) {
  const src = await loadPdf(bytes), one = await PDFDocument.create(), [pg] = await one.copyPages(src, [pageIndex]); one.addPage(pg); const inRange = pageIndex >= numbering.from - 1 && pageIndex <= numbering.to - 1;
  if (!inRange) return { bytes: await one.save(), label: null };
  const n = numbering.start + (pageIndex - (numbering.from - 1)), out = await addPageNumbers(await one.save(), { ...opts, start: n, pages: [0], sequential: true, total: numbering.last });
  return { bytes: out, label: n };
}

/** Images (JPEG/PNG bytes) → PDF. fit: 'page' (scaled onto a page size) | 'image' (page = image size). */
export async function imagesToPdf(images, { pageSize = 'A4', orientation = 'auto', margin = 24, fit = 'page' } = {}) {
  if (!images.length) throw new Error('Add at least one image.');
  const doc = await PDFDocument.create();
  for (const im of images) {
    const emb = im.type === 'png' ? await doc.embedPng(im.bytes) : await doc.embedJpg(im.bytes), iw = emb.width, ih = emb.height;
    if (fit === 'image') { const p = doc.addPage([iw, ih]); p.drawImage(emb, { x: 0, y: 0, width: iw, height: ih }); continue; }
    let [pw, ph] = PAGE_SIZES[pageSize] || PAGE_SIZES.A4; if (orientation === 'landscape' || (orientation === 'auto' && iw > ih)) [pw, ph] = [Math.max(pw, ph), Math.min(pw, ph)]; else [pw, ph] = [Math.min(pw, ph), Math.max(pw, ph)];
    const p = doc.addPage([pw, ph]), s = Math.min((pw - 2 * margin) / iw, (ph - 2 * margin) / ih), w = iw * s, h = ih * s; p.drawImage(emb, { x: (pw - w) / 2, y: (ph - h) / 2, width: w, height: h });
  }
  return doc.save();
}

/**
 * Plain text → PDF with word wrap and pagination. Text the standard PDF fonts can show (Western European) uses them, exactly as before.
 * When the text contains other scripts (and `loadFont` is given) bundled Unicode fonts are embedded instead: Arabic/Urdu/Persian with joining
 * and right-to-left order, Hindi (Devanagari) with conjuncts, Hebrew, Thai, Chinese/Japanese kana, Greek, Cyrillic, Armenian, Georgian and more.
 * Characters that no bundled font covers (for example emoji or Korean) are replaced with “?” and reported.
 */
export async function textToPdf(text, { font: fontName = 'Helvetica', size = 12, pageSize = 'A4', margin = 56, lineHeight = 1.35, title = '', loadFont } = {}) {
  const doc = await PDFDocument.create(), font = await doc.embedFont(StandardFonts[fontName] || StandardFonts.Helvetica); const unsupported = new Set();
  const raw = String(text).replace(/\t/g, '    ').replace(/\r/g, '');
  const encodable = (ch) => { try { font.encodeText(ch); return true; } catch { return false; } };
  const [pw, ph] = PAGE_SIZES[pageSize] || PAGE_SIZES.A4, maxW = pw - 2 * margin; let page = doc.addPage([pw, ph]), y = ph - margin - size;
  const newPage = () => { page = doc.addPage([pw, ph]); y = ph - margin - size; };
  let unicode = false;
  if (loadFont && [...raw].some((ch) => ch !== '\n' && !encodable(ch))) {
    unicode = true; const { UnicodeText } = await import('./unicode-text.js'); const U = new UnicodeText(doc, loadFont), o = { font: fontName };
    U.add(raw, o); await U.load(); const color = rgb(0.1, 0.1, 0.1);
    for (const para of raw.split('\n')) {
      if (!para.trim()) { if (y < margin) newPage(); y -= size * lineHeight; continue; }
      for (const line of U.wrap(para, o, size, maxW).lines) {
        const lh = Math.max(size * lineHeight, size * Math.min(line.faceLH, 1.7)); if (y < margin) newPage();
        U.draw(page, line, { x: margin, y, size, color, boxW: maxW }); y -= lh;
      }
    }
    for (const c of U.unsupported) unsupported.add(c);
  } else {
    const clean = (s) => [...s].map((ch) => { if (ch === '\n' || encodable(ch)) return ch; unsupported.add(ch); return '?'; }).join(''), lh = size * lineHeight;
    const draw = (line) => { if (y < margin) newPage(); if (line) page.drawText(line, { x: margin, y, size, font, color: rgb(0.1, 0.1, 0.1) }); y -= lh; };
    for (const para of clean(raw).split('\n')) {
      if (!para.trim()) { draw(''); continue; }
      let line = '';
      for (const word of para.split(/(\s+)/)) {
        if (!word) continue; const test = line + word;
        if (font.widthOfTextAtSize(test, size) <= maxW) { line = test; continue; }
        if (line.trim()) { draw(line.trimEnd()); line = ''; }
        let rest = word.trimStart(); while (rest && font.widthOfTextAtSize(rest, size) > maxW) { let k = rest.length; while (k > 1 && font.widthOfTextAtSize(rest.slice(0, k), size) > maxW) k--; draw(rest.slice(0, k)); rest = rest.slice(k); } line = rest;
      }
      draw(line.trimEnd());
    }
  }
  if (title) doc.setTitle(title); return { bytes: await doc.save(), unsupported: [...unsupported], pages: doc.getPageCount(), unicode };
}

/** Draw a PNG (signature) onto pages. x,y,w are fractions of the *visual* page, measured from its top-left. */
export async function stampImage(bytes, png, { pages = [0], x = 0.6, y = 0.85, width = 0.25 } = {}) {
  const doc = await loadPdf(bytes), img = await doc.embedPng(png), ar = img.height / img.width;
  for (const i of pages) {
    const page = doc.getPage(i), { width: W, height: H } = page.getSize(), rot = page.getRotation().angle, { vw, vh } = visualSize(W, H, rot);
    const w = vw * width, h = w * ar, vx = vw * x, vyTop = vh * y, vy = vh - vyTop - h; // visual bottom-left of image
    // draw using page transform for rotated pages
    const m = visualToPage(vx, vy, W, H, rot);
    page.drawImage(img, { x: m.x, y: m.y, width: w, height: h, rotate: degrees(m.angle) });
  }
  return doc.save();
}

export async function optimizePdf(bytes) {
  const doc = await loadPdf(bytes); doc.setProducer('Generated in the browser'); doc.setCreator('');
  return doc.save({ useObjectStreams: true, addDefaultPage: false });
}
/** Build a PDF from page images (JPEG bytes) whose page size equals the original page size in points. */
export async function pdfFromPageImages(pages) {
  const doc = await PDFDocument.create();
  for (const p of pages) { const img = await doc.embedJpg(p.jpeg), page = doc.addPage([p.width, p.height]); page.drawImage(img, { x: 0, y: 0, width: p.width, height: p.height }); }
  return doc.save();
}
