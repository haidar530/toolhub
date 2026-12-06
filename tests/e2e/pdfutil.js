import { createRequire } from 'node:module';
const pdfjs = await import('pdfjs-dist/legacy/build/pdf.mjs');
export async function pdfDoc(buf) { return pdfjs.getDocument({ data: new Uint8Array(buf), useSystemFonts: true, disableFontFace: true, verbosity: 0 }).promise; }
export async function pdfText(buf) { const d = await pdfDoc(buf); let t = ''; for (let i = 1; i <= d.numPages; i++) { const c = await (await d.getPage(i)).getTextContent(); t += c.items.map((x) => x.str).join(' ') + '\n'; } return t; }
export async function pdfPageTexts(buf) { const d = await pdfDoc(buf); const out = []; for (let i = 1; i <= d.numPages; i++) { const c = await (await d.getPage(i)).getTextContent(); out.push(c.items.map((x) => x.str).join(' ')); } return out; }
