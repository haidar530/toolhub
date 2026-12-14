// Generates invoice/receipt PDFs with pdf-lib. Latin text uses the standard Helvetica fonts (no font download). When the text holds other scripts
// (Arabic, Urdu, Hindi, Chinese, Greek, Cyrillic, Hebrew, Thai…) and a loadFont function is given, bundled OFL fonts are embedded (subset) and
// text is shaped and reordered for right-to-left scripts (see unicode-text.js).
import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';
import { invoiceTotals } from '../business/business.js';
export const winAnsi = (s) => String(s ?? '').replace(/[‘’]/g, "'").replace(/[“”]/g, '"').replace(/[–—]/g, '-').replace(/…/g, '...').replace(/\r/g, '').replace(/[^\n\x20-\x7e -ÿ€]/g, '?');
export const hasUnsupported = (s) => /[^\n\r\x20-\x7e -ÿ€‘’“”–—…]/.test(String(s ?? ''));
function wrapStd(font, text, size, width) {
  const out = [];
  for (const para of winAnsi(text).split('\n')) {
    let line = '';
    for (const word of para.split(' ')) { const t = line ? line + ' ' + word : word; if (font.widthOfTextAtSize(t, size) <= width) line = t; else { if (line) out.push(line); line = word; } }
    out.push(line);
  }
  return out;
}
export const TEMPLATES = { modern: { label: 'Modern (blue)', accent: [0.145, 0.388, 0.922], accentCss: '#2563eb', band: true }, classic: { label: 'Classic (black and white)', accent: [0.06, 0.09, 0.16], accentCss: '#111827', band: false }, green: { label: 'Fresh (green)', accent: [0.02, 0.45, 0.33], accentCss: '#059669', band: true } };
export const money = (n, cur) => { try { return new Intl.NumberFormat('en-US', { style: 'currency', currency: cur }).format(n); } catch { return `${cur} ${n.toFixed(2)}`; } };
/** doc: { kind:'invoice'|'receipt', number, date, due, from:{name,address}, to:{name,address}, items:[{desc,qty,price}], discountPct, taxPct, shipping, currency, notes } */
export async function buildDocumentPdf(doc, { loadFont } = {}) {
  const t = invoiceTotals({ items: doc.items, discountPct: doc.discountPct || 0, discountFixed: doc.discountFixed || 0, taxPct: doc.taxPct || 0, shipping: doc.shipping || 0 });
  const pdf = await PDFDocument.create(); const font = await pdf.embedFont(StandardFonts.Helvetica), bold = await pdf.embedFont(StandardFonts.HelveticaBold);
  const strings = [doc.number, doc.date, doc.due, doc.from?.name, doc.from?.address, doc.to?.name, doc.to?.address, doc.notes, doc.currency, ...t.lines.map((l) => l.desc)].map((v) => String(v ?? ''));
  const moneyStrings = [money(0, doc.currency), money(t.subtotal, doc.currency), money(t.discount, doc.currency), money(t.tax, doc.currency), money(t.shipping, doc.currency), money(t.total, doc.currency), ...t.lines.flatMap((l) => [money(Number(l.price), doc.currency), money(l.amount, doc.currency)])];
  let ut = null;
  if (typeof loadFont === 'function' && hasUnsupported([...strings, ...moneyStrings].join(' '))) {
    const { UnicodeText } = await import('./unicode-text.js'); ut = new UnicodeText(pdf, loadFont);
    for (const v of [...strings, ...moneyStrings, 'INVOICE RECEIPT Description Qty Unit price Amount Subtotal Discount Tax Shipping Total Notes FROM BILL TO SOLD BY CUSTOMER Date: Due: #']) { ut.add(v, { font: 'Helvetica' }); ut.add(v, { font: 'Helvetica', bold: true }); }
    await ut.load();
  }
  const W = 595.28, H = 841.89, M = 48; let page = pdf.addPage([W, H]); let y = H - M; const ink = rgb(0.06, 0.09, 0.16), grey = rgb(0.4, 0.45, 0.52), accent = rgb(...(TEMPLATES[doc.template] || TEMPLATES.modern).accent);
  const fo = (f) => ({ font: 'Helvetica', bold: f === bold });
  // text(): `s` is a string or a laid-out line from wrap(); boxW right-aligns right-to-left text inside its column
  const text = (s, x, yy, size = 10, f = font, color = ink, boxW) => { if (!ut) return page.drawText(winAnsi(s), { x, y: yy, size, font: f, color }); const ln = typeof s === 'string' ? ut.line(s, fo(f), size) : s; ut.draw(page, ln, { x, y: yy, size, color, boxW }); };
  const right = (s, xr, yy, size = 10, f = font, color = ink) => { if (!ut) { const w = f.widthOfTextAtSize(winAnsi(s), size); return text(s, xr - w, yy, size, f, color); } const ln = ut.line(String(s ?? ''), fo(f), size); text(ln, xr - ln.w, yy, size, f, color); };
  const wrap = (f, str, size, width) => (ut ? String(str ?? '').split('\n').flatMap((para) => ut.wrap(para, fo(f), size, width).lines) : wrapStd(f, str, size, width));
  let titleY = y - 18;
  if (doc.logo?.bytes) { try { const im = doc.logo.type === 'png' ? await pdf.embedPng(doc.logo.bytes) : await pdf.embedJpg(doc.logo.bytes), k = Math.min(1, 150 / im.width, 48 / im.height); page.drawImage(im, { x: M, y: y - 48 * 1 + (48 - im.height * k), width: im.width * k, height: im.height * k }); titleY = y - 66; y -= 30; } catch { /* unreadable logo: skip it */ } }
  text(doc.kind === 'receipt' ? 'RECEIPT' : 'INVOICE', M, titleY, 24, bold, accent); right(`# ${doc.number || ''}`, W - M, y - 14, 12, bold);
  right(`Date: ${doc.date || ''}`, W - M, y - 30, 10, font, grey); if (doc.kind !== 'receipt' && doc.due) right(`Due: ${doc.due}`, W - M, y - 44, 10, font, grey);
  y -= 70;
  const block = (label, p, x) => { text(label, x, y, 9, bold, grey); let yy = y - 14; text(p.name || '', x, yy, 11, bold, ink, 220); for (const l of wrap(font, p.address || '', 10, 220)) { yy -= 13; text(l, x, yy, 10, font, ink, 220); } return yy; };
  const y1 = block(doc.kind === 'receipt' ? 'SOLD BY' : 'FROM', doc.from || {}, M), y2 = block(doc.kind === 'receipt' ? 'CUSTOMER' : 'BILL TO', doc.to || {}, W / 2 + 10); y = Math.min(y1, y2) - 30;
  const cols = { desc: M, qty: 340, price: 410, amt: W - M };
  const header = () => { page.drawRectangle({ x: M - 6, y: y - 6, width: W - 2 * M + 12, height: 22, color: rgb(0.94, 0.96, 0.99) }); text('Description', cols.desc, y, 9, bold, grey); right('Qty', cols.qty + 20, y, 9, bold, grey); right('Unit price', cols.price + 55, y, 9, bold, grey); right('Amount', cols.amt, y, 9, bold, grey); y -= 24; };
  header();
  for (const l of t.lines) {
    const lines = wrap(font, l.desc || '', 10, 270); if (y - lines.length * 13 < M + 150) { page = pdf.addPage([W, H]); y = H - M; header(); }
    lines.forEach((ln, i) => { text(ln, cols.desc, y - i * 13, 10, font, ink, 270); }); right(String(l.qty), cols.qty + 20, y, 10); right(money(Number(l.price), doc.currency), cols.price + 55, y, 10); right(money(l.amount, doc.currency), cols.amt, y, 10);
    y -= Math.max(1, lines.length) * 13 + 8; page.drawLine({ start: { x: M, y: y + 13 }, end: { x: W - M, y: y + 13 }, thickness: 0.5, color: rgb(0.89, 0.91, 0.94) });
  }
  if (y < M + 140) { page = pdf.addPage([W, H]); y = H - M; }
  y -= 12; const row = (label, val, f = font, size = 10) => { text(label, 360, y, size, f); right(val, cols.amt, y, size, f); y -= 16; };
  row('Subtotal', money(t.subtotal, doc.currency)); if (t.discount) row(`Discount${doc.discountPct && !doc.discountFixed ? ` (${doc.discountPct}%)` : ''}`, '-' + money(t.discount, doc.currency)); if (doc.taxPct) row(`Tax (${doc.taxPct}%)`, money(t.tax, doc.currency)); if (t.shipping) row('Shipping', money(t.shipping, doc.currency));
  page.drawLine({ start: { x: 360, y: y + 10 }, end: { x: W - M, y: y + 10 }, thickness: 1, color: ink }); y -= 4; row('Total', money(t.total, doc.currency), bold, 13);
  if (doc.notes) { y -= 16; text('Notes', M, y, 9, bold, grey); y -= 14; for (const l of wrap(font, doc.notes, 10, W - 2 * M)) { if (y < M) { page = pdf.addPage([W, H]); y = H - M; } text(l, M, y, 10, font, ink, W - 2 * M); y -= 13; } }
  pdf.setTitle(`${doc.kind === 'receipt' ? 'Receipt' : 'Invoice'} ${doc.number || ''}`); pdf.setProducer('Generated in the browser'); pdf.setCreator('');
  return { bytes: await pdf.save(), totals: t, unicode: !!ut, unsupported: ut ? ut.unsupported : [] };
}
