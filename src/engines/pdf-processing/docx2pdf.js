// Basic Word → PDF: mammoth turns .docx into simple HTML; this module lays that HTML out into a PDF with pdf-lib.
import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';
import { PAGE_SIZES } from './pdf.js';

const BLOCK = new Set(['P', 'H1', 'H2', 'H3', 'H4', 'H5', 'H6', 'LI', 'TR', 'BLOCKQUOTE', 'PRE']);
/** Convert a DOM element (mammoth HTML) into blocks: { type:'p'|'h1'..|'li'|'row', runs:[{text,bold,italic}], marker? } */
export function htmlToBlocks(root) {
  const blocks = []; let images = 0;
  const runsOf = (node, st = { bold: false, italic: false }, out = []) => {
    for (const ch of node.childNodes) {
      if (ch.nodeType === 3) { const t = ch.textContent.replace(/\s+/g, ' '); if (t) out.push({ text: t, ...st }); continue; }
      if (ch.nodeType !== 1) continue; const tag = ch.tagName;
      if (tag === 'BR') { out.push({ text: '\n', ...st }); continue; } if (tag === 'IMG') { images++; continue; }
      runsOf(ch, { bold: st.bold || tag === 'STRONG' || tag === 'B', italic: st.italic || tag === 'EM' || tag === 'I' }, out);
    }
    return out;
  };
  const walk = (el, ctx = {}) => {
    for (const ch of el.children) {
      const tag = ch.tagName;
      if (tag === 'UL' || tag === 'OL') { let n = 1; for (const li of ch.children) { if (li.tagName !== 'LI') continue; const own = li.cloneNode(true); own.querySelectorAll('ul,ol').forEach((x) => x.remove()); blocks.push({ type: 'li', runs: runsOf(own), marker: tag === 'OL' ? `${n++}.` : '•', depth: (ctx.depth || 0) }); const nested = [...li.children].filter((x) => x.tagName === 'UL' || x.tagName === 'OL'); nested.forEach((x) => walk({ children: [x] }, { depth: (ctx.depth || 0) + 1 })); } }
      else if (tag === 'TABLE') { for (const tr of ch.querySelectorAll('tr')) { const cells = [...tr.children].map((c) => c.textContent.replace(/\s+/g, ' ').trim()); blocks.push({ type: 'row', runs: [{ text: cells.join('   |   '), bold: false, italic: false }] }); } blocks.push({ type: 'gap', runs: [] }); }
      else if (/^H[1-6]$/.test(tag)) blocks.push({ type: tag.toLowerCase(), runs: runsOf(ch).map((r) => ({ ...r, bold: true })) });
      else if (tag === 'P' || tag === 'BLOCKQUOTE' || tag === 'PRE') { const runs = runsOf(ch); if (runs.some((r) => r.text.trim()) || ch.querySelector('img')) blocks.push({ type: 'p', runs }); else blocks.push({ type: 'gap', runs: [] }); }
      else if (ch.children.length) walk(ch, ctx); else if (ch.textContent.trim()) blocks.push({ type: 'p', runs: [{ text: ch.textContent.trim(), bold: false, italic: false }] });
    }
  };
  walk(root); return { blocks, images };
}

const SIZES = { h1: 22, h2: 18, h3: 15, h4: 13, h5: 12, h6: 11.5, p: 11, li: 11, row: 10 };
export async function blocksToPdf(blocks, { pageSize = 'A4', margin = 64, title = '' } = {}) {
  const doc = await PDFDocument.create(), F = { n: await doc.embedFont(StandardFonts.Helvetica), b: await doc.embedFont(StandardFonts.HelveticaBold), i: await doc.embedFont(StandardFonts.HelveticaOblique), bi: await doc.embedFont(StandardFonts.HelveticaBoldOblique) };
  const fontOf = (r) => (r.bold && r.italic ? F.bi : r.bold ? F.b : r.italic ? F.i : F.n); const unsupported = new Set();
  const safe = (t) => [...t].map((ch) => { if (ch === '\n') return ch; try { F.n.encodeText(ch); return ch; } catch { unsupported.add(ch); return '?'; } }).join('');
  const [pw, ph] = PAGE_SIZES[pageSize] || PAGE_SIZES.A4, maxW = pw - 2 * margin; let page = doc.addPage([pw, ph]), y = ph - margin; const bottom = margin;
  const ensure = (need) => { if (y - need < bottom) { page = doc.addPage([pw, ph]); y = ph - margin; } };
  for (const b of blocks) {
    if (b.type === 'gap') { y -= 8; continue; }
    const size = SIZES[b.type] || 11, lh = size * 1.35, indent = b.type === 'li' ? 18 + (b.depth || 0) * 18 : 0, topGap = /^h\d$/.test(b.type) ? size * 0.6 : 0; y -= topGap;
    // tokenise into words with fonts
    const toks = []; for (const r of b.runs) for (const part of safe(r.text).split(/(\n|\s+)/)) if (part) toks.push({ t: part, f: fontOf(r) });
    let line = [], w = 0; const lines = []; const flush = () => { lines.push(line); line = []; w = 0; };
    for (const tk of toks) {
      if (tk.t === '\n') { flush(); continue; } const tw = tk.f.widthOfTextAtSize(tk.t, size), isSp = /^\s+$/.test(tk.t);
      if (isSp) { if (line.length) { line.push(tk); w += tw; } continue; }
      if (w + tw > maxW - indent && line.length) { while (line.length && /^\s+$/.test(line[line.length - 1].t)) line.pop(); flush(); }
      if (tw > maxW - indent) { let rest = tk.t; while (rest) { let k = rest.length; while (k > 1 && tk.f.widthOfTextAtSize(rest.slice(0, k), size) > maxW - indent) k--; line.push({ t: rest.slice(0, k), f: tk.f }); rest = rest.slice(k); if (rest) flush(); else w = tk.f.widthOfTextAtSize(line[line.length - 1].t, size); } continue; }
      line.push(tk); w += tw;
    }
    if (line.length) flush(); if (!lines.length) lines.push([]);
    lines.forEach((ln, li) => {
      ensure(lh); y -= size; let x = margin + indent;
      if (b.type === 'li' && li === 0) page.drawText(b.marker, { x: margin + indent - 16, y, size, font: F.n, color: rgb(0.1, 0.1, 0.1) });
      for (const tk of ln) { if (/^\s+$/.test(tk.t)) { x += tk.f.widthOfTextAtSize(tk.t, size); continue; } page.drawText(tk.t, { x, y, size, font: tk.f, color: rgb(0.1, 0.1, 0.1) }); x += tk.f.widthOfTextAtSize(tk.t, size); }
      y -= lh - size;
    });
    y -= b.type === 'li' || b.type === 'row' ? 2 : size * 0.45;
  }
  if (title) doc.setTitle(title); return { bytes: await doc.save(), pages: doc.getPageCount(), unsupported: [...unsupported] };
}
