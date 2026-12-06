import { createRequire } from 'node:module';
const pdfjs = await import('pdfjs-dist/legacy/build/pdf.mjs');
export async function pdfDoc(buf) { return pdfjs.getDocument({ data: new Uint8Array(buf), useSystemFonts: true, disableFontFace: true, verbosity: 0 }).promise; }
export async function pdfText(buf) { const d = await pdfDoc(buf); let t = ''; for (let i = 1; i <= d.numPages; i++) { const c = await (await d.getPage(i)).getTextContent(); t += c.items.map((x) => x.str).join(' ') + '\n'; } return t; }
export async function pdfPageTexts(buf) { const d = await pdfDoc(buf); const out = []; for (let i = 1; i <= d.numPages; i++) { const c = await (await d.getPage(i)).getTextContent(); out.push(c.items.map((x) => x.str).join(' ')); } return out; }

import { PDFDocument, StandardFonts } from 'pdf-lib';
export async function makePdf(n = 3, label = 'Page') { const d = await PDFDocument.create(), f = await d.embedFont(StandardFonts.Helvetica); for (let i = 1; i <= n; i++) { const p = d.addPage([300, 400]); p.drawText(`${label} ${i} body`, { x: 40, y: 300, size: 18, font: f }); } return Buffer.from(await d.save()); }
export async function imageOnlyPdf(jpgOrPng, type = 'png') { const d = await PDFDocument.create(); const img = type === 'png' ? await d.embedPng(jpgOrPng) : await d.embedJpg(jpgOrPng); const p = d.addPage([300, 400]); p.drawImage(img, { x: 0, y: 0, width: 300, height: 400 }); return Buffer.from(await d.save()); }
export async function pdfInfo(buf) { const d = await pdfDoc(buf); const pages = []; for (let i = 1; i <= d.numPages; i++) { const p = await d.getPage(i); const vp = p.getViewport({ scale: 1 }); pages.push({ w: Math.round(vp.width), h: Math.round(vp.height), rotate: p.rotate }); } return { count: d.numPages, pages }; }
// Image paint operations on a page with their transform (position/size in PDF user space).
export async function pageImages(buf, pageNo = 1) {
  const pdfjs = await import('pdfjs-dist/legacy/build/pdf.mjs'), { OPS } = pdfjs; const d = await pdfDoc(buf), p = await d.getPage(pageNo), list = await p.getOperatorList(), out = [];
  let ctm = [1, 0, 0, 1, 0, 0]; const stack = [];
  const mul = (M, C) => [M[0] * C[0] + M[1] * C[2], M[0] * C[1] + M[1] * C[3], M[2] * C[0] + M[3] * C[2], M[2] * C[1] + M[3] * C[3], M[4] * C[0] + M[5] * C[2] + C[4], M[4] * C[1] + M[5] * C[3] + C[5]];
  for (let i = 0; i < list.fnArray.length; i++) {
    const fn = list.fnArray[i], a = list.argsArray[i];
    if (fn === OPS.save) stack.push(ctm); else if (fn === OPS.restore) ctm = stack.pop() || [1, 0, 0, 1, 0, 0]; else if (fn === OPS.transform) ctm = mul(a, ctm);
    else if (fn === OPS.paintImageXObject || fn === OPS.paintInlineImageXObject || fn === OPS.paintImageXObjectRepeat) out.push({ t: ctm }); // t = [w,0,0,h,x,y] in PDF user space
  }
  return out;
}
