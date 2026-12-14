// Word (.docx) → PDF converter that works on the DOCX XML directly and runs entirely in the browser.
import regeneratorRuntime from 'regenerator-runtime';
import fontkit from '@pdf-lib/fontkit';
import { PDFDocument } from 'pdf-lib';
import { site } from '../../config/site.config.js';
import { parseDocx } from './parse.js';
import { FontManager } from './fonts.js';
import { createLayout } from './layout.js';
import { paginate } from './flow.js';
import { createRenderer } from './render.js';

globalThis.regeneratorRuntime ||= regeneratorRuntime; // required by fontkit's Indic shaper (set explicitly: no eval, CSP-safe)

/**
 * @param {Uint8Array} bytes  the .docx file
 * @param {{loadFont:(file:string)=>Promise<Uint8Array>, convertImage?:(bytes:Uint8Array,mime:string)=>Promise<Uint8Array|null>, title?:string}} opts
 */
export async function convertDocx(bytes, { loadFont, convertImage, title } = {}) {
  const report = { unsupported: new Set(), imagesDrawn: 0, imagesSkipped: 0, imageTypesSkipped: new Set(), notes: new Set(), counts: {}, fonts: new Map(), pages: 0 };
  const model = parseDocx(bytes, { report });
  const pdf = await PDFDocument.create(); pdf.registerFontkit(fontkit); if (title) pdf.setTitle(title); pdf.setProducer(`${site.name} Word to PDF`); pdf.setCreator(site.name);
  const fm = new FontManager(pdf, loadFont, report);

  // 1. fonts: collect every (font, style, text) that will be drawn, then load what is needed
  const hfBlocksAll = new Set(); model.sections.forEach((s) => Object.values(s.hf).forEach((b) => hfBlocksAll.add(b)));
  const req = (r, text) => fm.require(r.font?.hAnsi || r.font?.ascii || 'Times New Roman', !!r.b, !!r.i, r.caps || r.smallCaps ? text.toUpperCase() : text);
  const visit = (blocks) => {
    for (const b of blocks) {
      if (b.t === 'p') {
        for (const it of b.items) { if (it.t === 'text') req(it.r, it.text); else if (it.t === 'field') req(it.r, '0123456789'); else if (it.t === 'tab') req(it.r, ' .-_·'); else if (it.t === 'br') req(it.r, ' '); }
        req(b.mark, ' '); if (b.label) req(b.label.r, b.label.text + ' ');
      } else if (b.t === 'tbl') for (const row of b.rows) for (const c of row.cells) if (c.blocks) visit(c.blocks);
    }
  };
  model.sections.forEach((s) => visit(s.blocks)); hfBlocksAll.forEach(visit);
  await fm.prepare();
  for (const [name, fam] of fm.subst) report.fonts.set(name, fam);

  // 2. images → embedded PDF images (png/jpeg directly; other raster types through the injected converter)
  const imgs = new Map();
  for (const [path, { bytes: ib, mime }] of model.images) {
    try {
      let data = ib, m = mime;
      if (!/^image\/(png|jpeg)$/.test(m) && convertImage && /^image\/(gif|bmp|webp|tiff)$/.test(m)) { data = await convertImage(ib, m); m = 'image/png'; }
      if (!data || !/^image\/(png|jpeg)$/.test(m)) { report.imageTypesSkipped.add(mime.replace('image/', '').toUpperCase()); continue; }
      const pi = m === 'image/png' ? await pdf.embedPng(data) : await pdf.embedJpg(data); imgs.set(path, { pdf: pi, w: pi.width * 0.75, h: pi.height * 0.75 });
    } catch { report.imageTypesSkipped.add(mime.replace('image/', '').toUpperCase() + ' (damaged)'); }
  }

  // 3. layout + pagination
  const layout = createLayout({ fm, report, defaultTab: model.settings.defaultTab, image: (p) => imgs.get(p) || null });
  const hfFor = (page, kind) => { const p = page.sec.props; let type = 'default'; if (p.titlePg && page.firstInSection) type = 'first'; else if (model.settings.evenOdd && page.no % 2 === 0) type = 'even'; return page.sec.hf[`${kind}:${type}`] || null; };
  const textW = (p) => p.w - p.mar.left - p.mar.right - (p.mar.gutter || 0), hfCache = new Map();
  const hfItems = (page, kind, total) => { const blocks = hfFor(page, kind); if (!blocks) return []; return layout.layoutBlocks(blocks, textW(page.sec.props), { PAGE: String(page.no), NUMPAGES: String(total) }, { noBefore: false }); };
  const hf = { height: (page, kind) => { const k = kind + page.no + '|' + page.secIdx; if (hfCache.has(k)) return hfCache.get(k); const h = hfItems(page, kind, 99).reduce((a, i) => a + i.h, 0); hfCache.set(k, h); return h; } };
  const { pages } = paginate(model, layout, null, hf, report);

  // 4. draw
  const total = pages.length;
  for (const pg of pages) {
    const page = pdf.addPage([pg.w, pg.h]), R = createRenderer(pdf, page, pg.h), p = pg.sec.props, left = p.mar.left + (p.mar.gutter || 0);
    const drawFloats = (behind) => { for (const f of pg.floats) { if (!!f.anchor.behind !== behind) continue; const { x, y } = R.floatPos(f, pg); R.drawImg({ img: f.img, w: f.w, h: f.h, crop: f.crop }, x, y + (pg.shift || 0)); } };
    // header / footer (laid out again with the real page numbers)
    const header = hfItems(pg, 'header', total), footer = hfItems(pg, 'footer', total);
    let y = p.mar.header; for (const it of header) { R.drawItem(it, left, y); if (it.floats) for (const f of it.floats) pg.floats.push({ ...f, px: left, py: y, secProps: p, colX: left, colW: textW(p) }); y += it.h; }
    const fh = footer.reduce((a, i) => a + i.h, 0); y = pg.h - p.mar.footer - fh; for (const it of footer) { R.drawItem(it, left, y); if (it.floats) for (const f of it.floats) pg.floats.push({ ...f, px: left, py: y, secProps: p, colX: left, colW: textW(p) }); y += it.h; }
    drawFloats(true);
    for (const r of pg.items) R.drawItem(r.it, r.x, r.y + (pg.shift || 0));
    drawFloats(false);
  }
  report.pages = total;
  return { bytes: await pdf.save(), pages: total, report };
}
