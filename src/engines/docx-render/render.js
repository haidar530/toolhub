// Draws laid-out pages into a pdf-lib document. All text is real, selectable text drawn with embedded (subset) fonts.
import { rgb, pushGraphicsState, popGraphicsState, rectangle, clip, endPath, PDFName, PDFString } from 'pdf-lib';

const col = (hex) => { const h = (hex || '000000').padStart(6, '0'); return rgb(parseInt(h.slice(0, 2), 16) / 255, parseInt(h.slice(2, 4), 16) / 255, parseInt(h.slice(4, 6), 16) / 255); };

export function createRenderer(pdf, page, H) {
  const Y = (y) => H - y;
  const line = (x1, y1, x2, y2, b) => {
    if (!b) return; const opt = { color: col(b.color === 'auto' ? '000000' : b.color), thickness: b.dbl ? Math.max(0.3, b.w / 3) : b.w, ...(b.dash ? { dashArray: b.dash.map((d) => d * Math.max(1, b.w)), dashPhase: 0 } : {}) };
    if (b.dbl) { const vert = Math.abs(x1 - x2) < 0.01, g = Math.max(1, b.w); for (const s of [-g / 2 - opt.thickness / 2, g / 2 + opt.thickness / 2]) page.drawLine({ start: { x: x1 + (vert ? s : 0), y: Y(y1 + (vert ? 0 : s)) }, end: { x: x2 + (vert ? s : 0), y: Y(y2 + (vert ? 0 : s)) }, ...opt }); }
    else page.drawLine({ start: { x: x1, y: Y(y1) }, end: { x: x2, y: Y(y2) }, ...opt });
  };
  const rect = (x, y, w, h, color) => { if (w > 0 && h > 0) page.drawRectangle({ x, y: Y(y + h), width: w, height: h, color: col(color), borderWidth: 0 }); };
  const addLink = (x, y, w, h, url) => {
    if (!/^(https?:|mailto:|tel:)/i.test(url)) return;
    const ctx = pdf.context, annot = ctx.obj({ Type: 'Annot', Subtype: 'Link', Rect: [x, Y(y + h), x + w, Y(y)], Border: [0, 0, 0], A: { Type: 'Action', S: 'URI', URI: PDFString.of(url) } });
    page.node.addAnnot(ctx.register(annot));
  };
  const drawImg = (a, x, y) => {
    const im = a.img; if (!im || !im.pdf) return;
    if (a.crop) {
      const { l, t, r, b } = a.crop, fw = a.w / (1 - l - r), fh = a.h / (1 - t - b);
      page.pushOperators(pushGraphicsState(), rectangle(x, Y(y + a.h), a.w, a.h), clip(), endPath());
      page.drawImage(im.pdf, { x: x - l * fw, y: Y(y + a.h + b * fh), width: fw, height: fh }); page.pushOperators(popGraphicsState());
    } else page.drawImage(im.pdf, { x, y: Y(y + a.h), width: a.w, height: a.h });
  };
  function drawLine(it, x, yTop) {
    const bx = it.box;
    if (bx) {
      if (bx.shd) rect(x + bx.x0, yTop, bx.x1 - bx.x0, it.h, bx.shd);
      if (bx.top) line(x + bx.x0, yTop - bx.top.space, x + bx.x1, yTop - bx.top.space, bx.top);
      if (bx.bottom) line(x + bx.x0, yTop + it.h + bx.bottom.space, x + bx.x1, yTop + it.h + bx.bottom.space, bx.bottom);
      if (bx.left) line(x + bx.x0 - bx.left.space, yTop, x + bx.x0 - bx.left.space, yTop + it.h, bx.left);
      if (bx.right) line(x + bx.x1 + bx.right.space, yTop, x + bx.x1 + bx.right.space, yTop + it.h, bx.right);
    }
    const base = yTop + it.base;
    for (const a of it.atoms) {
      const ax = x + a.x;
      if (a.type === 'img') { drawImg(a, ax, base - a.h); continue; }
      const f = a.face, sz = a.size, by = base - (a.shift || 0);
      if (a.shd || a.hl) rect(ax, by - f.asc * sz, a.w, (f.asc + f.desc) * sz, a.hl || a.shd);
      if (a.type === 'leader') { const cw = f.width(a.ch, sz), n = Math.floor(a.w / cw) - 0; if (n > 0) page.drawText(a.ch.repeat(n), { x: ax + a.w - n * cw, y: Y(base), size: sz, font: f.pdfFont, color: col(a.color) }); continue; }
      if (a.type === 'text' && a.text.trim() !== '' || a.type === 'text' && a.text) {
        page.drawText(a.text, { x: ax, y: Y(by), size: sz, font: f.pdfFont, color: col(a.color) });
        if (a.link) addLink(ax, by - f.asc * sz, a.w, (f.asc + f.desc) * sz, a.link);
      }
      if (a.u) line(ax, by + sz * 0.1, ax + a.w, by + sz * 0.1, { w: Math.max(0.4, sz / 18), color: a.color });
      if (a.strike) line(ax, by - sz * 0.28, ax + a.w, by - sz * 0.28, { w: Math.max(0.4, sz / 18), color: a.color });
    }
  }
  function drawRow(row, x, yTop) {
    const ox = x + row.off;
    for (const c of row.cells) if (c.shd) rect(ox + c.x, yTop, c.w, c.spanH ?? row.h, c.shd);
    for (const c of row.cells) {
      const boxH = c.spanH ?? row.h, contentH = c.items.reduce((a, i) => a + i.h, 0); let y = yTop + c.mar.top;
      if (c.vAlign === 'center') y = yTop + (boxH - contentH) / 2; else if (c.vAlign === 'bottom') y = yTop + boxH - contentH - c.mar.bottom;
      y = Math.max(yTop + (c.vAlign === 'top' ? c.mar.top : 0), y);
      for (const it of c.items) { drawItem(it, ox + c.x + c.mar.left, y); y += it.h; }
    }
    for (const c of row.cells) { const b = c.borders, bx = ox + c.x, bh = c.spanH ?? row.h; line(bx, yTop, bx + c.w, yTop, b.top); line(bx, yTop + bh, bx + c.w, yTop + bh, b.bottom); line(bx, yTop, bx, yTop + bh, b.left); line(bx + c.w, yTop, bx + c.w, yTop + bh, b.right); }
  }
  function drawItem(it, x, y) {
    if (it.kind === 'line') drawLine(it, x, y); else if (it.kind === 'row') drawRow(it, x, y);
  }
  const floatPos = (f, pg) => {
    const a = f.anchor, p = f.secProps; let x, y;
    const baseX = { page: [0, pg.w], margin: [p.mar.left, pg.w - p.mar.left - p.mar.right], leftMargin: [0, p.mar.left], rightMargin: [pg.w - p.mar.right, p.mar.right], insideMargin: [0, p.mar.left], outsideMargin: [pg.w - p.mar.right, p.mar.right], column: [f.colX, f.colW], character: [f.px, 0] }[a.relH] || [f.colX, f.colW];
    const baseY = { page: [0, pg.h], margin: [p.mar.top, pg.h - p.mar.top - p.mar.bottom], topMargin: [0, p.mar.top], bottomMargin: [pg.h - p.mar.bottom, p.mar.bottom], insideMargin: [0, p.mar.top], outsideMargin: [pg.h - p.mar.bottom, p.mar.bottom], paragraph: [f.py, 0], line: [f.py, 0], text: [f.py, 0] }[a.relV] || [f.py, 0];
    x = a.alignH ? (a.alignH === 'center' ? baseX[0] + (baseX[1] - f.w) / 2 : a.alignH === 'right' || a.alignH === 'outside' ? baseX[0] + baseX[1] - f.w : baseX[0]) : baseX[0] + a.offH;
    y = a.alignV ? (a.alignV === 'center' ? baseY[0] + (baseY[1] - f.h) / 2 : a.alignV === 'bottom' || a.alignV === 'outside' ? baseY[0] + baseY[1] - f.h : baseY[0]) : baseY[0] + a.offV;
    return { x, y };
  };
  return { drawItem, drawImg, floatPos, line, rect };
}
