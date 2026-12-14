import { describe, it, expect, beforeAll } from 'vitest';
import fs from 'node:fs';
import { JSDOM } from 'jsdom';
import { Document, Packer, Paragraph, TextRun, HeadingLevel, Table, TableRow, TableCell, Header, Footer, PageNumber, AlignmentType, PageBreak, WidthType } from 'docx';
import { PDFDocument } from 'pdf-lib';
import { setXmlParser } from '../../src/engines/docx-render/xml.js';
import { convertDocx } from '../../src/engines/docx-render/index.js';
import { levelsFor, reorder } from '../../src/engines/docx-render/bidi.js';
import { prepareFont, needsGlyphPadding } from '../../src/engines/docx-render/fontprep.js';
const pdfjs = await import('pdfjs-dist/legacy/build/pdf.mjs');
const FONTS = new URL('../../public/fonts/', import.meta.url);
const loadFont = async (f) => new Uint8Array(fs.readFileSync(new URL(f, FONTS)));
const open = (b) => pdfjs.getDocument({ data: new Uint8Array(b), useSystemFonts: true, verbosity: 0 }).promise;
const pages = async (b) => { const d = await open(b), o = []; for (let i = 1; i <= d.numPages; i++) o.push((await (await d.getPage(i)).getTextContent()).items.map((x) => x.str).join('')); return o; };
const conv = async (doc) => convertDocx(new Uint8Array(await Packer.toBuffer(doc)), { loadFont, title: 't' });
beforeAll(() => { const dom = new JSDOM(''); setXmlParser((t) => new dom.window.DOMParser().parseFromString(t, 'application/xml')); });

describe('docx → pdf engine', () => {
  it('keeps text selectable, embeds fonts, honours page size and page breaks', async () => {
    const r = await conv(new Document({ sections: [{ properties: { page: { size: { width: 11906, height: 16838 } } }, children: [new Paragraph({ text: 'Quarterly Plan', heading: HeadingLevel.HEADING_1 }), new Paragraph({ children: [new TextRun('Normal '), new TextRun({ text: 'bold', bold: true, color: 'FF0000' })] }), new Paragraph({ children: [new PageBreak(), new TextRun('Second page')] })] }] }));
    expect(r.pages).toBe(2); const t = await pages(r.bytes); expect(t[0]).toContain('Quarterly Plan'); expect(t[0]).toContain('Normal bold'); expect(t[1]).toContain('Second page');
    const d = await PDFDocument.load(r.bytes); const sz = d.getPage(0).getSize(); expect(Math.round(sz.width)).toBe(595); expect(Math.round(sz.height)).toBe(842);
    const { PDFName, PDFDict } = await import('pdf-lib'); let embedded = 0; for (const [, o] of d.context.enumerateIndirectObjects()) if (o instanceof PDFDict && o.has(PDFName.of('FontFile2'))) embedded++; expect(embedded).toBeGreaterThan(0);
    const pg = await (await open(r.bytes)).getPage(1), ops = await pg.getOperatorList(); expect(ops.argsArray.some((a, i) => ops.fnArray[i] === pdfjs.OPS.setFillRGBColor && a[0] === '#ff0000')).toBe(true);
  });
  it('draws headers, footers with PAGE/NUMPAGES, and table text', async () => {
    const cell = (t) => new TableCell({ width: { size: 3000, type: WidthType.DXA }, children: [new Paragraph(t)] });
    const body = [new Table({ rows: [new TableRow({ children: [cell('Item'), cell('Price')] }), new TableRow({ children: [cell('Widget'), cell('9.50')] })] }), new Paragraph({ children: [new PageBreak()] }), new Paragraph('Last')];
    const r = await conv(new Document({ sections: [{ headers: { default: new Header({ children: [new Paragraph('Company Header')] }) }, footers: { default: new Footer({ children: [new Paragraph({ alignment: AlignmentType.CENTER, children: [new TextRun({ children: ['Page ', PageNumber.CURRENT, ' of ', PageNumber.TOTAL_PAGES] })] })] }) }, children: body }] }));
    const t = await pages(r.bytes); expect(t.length).toBe(2); expect(t[0]).toContain('Company Header'); expect(t[0]).toContain('Widget'); expect(t[0]).toContain('9.50'); expect(t[0]).toMatch(/Page 1 of 2/); expect(t[1]).toMatch(/Page 2 of 2/);
  });
  it('paginates long documents and draws non-Latin scripts instead of “?”', async () => {
    const kids = [new Paragraph({ text: '你好，世界 Привет مرحبا שלום' }), ...Array.from({ length: 120 }, (_, i) => new Paragraph(`Paragraph ${i} with enough words to fill a line and then wrap around the page width at least once or twice.`))];
    const r = await conv(new Document({ sections: [{ children: kids }] })); expect(r.pages).toBeGreaterThan(2); const t = (await pages(r.bytes)).join('|'); expect(t).toContain('Paragraph 119'); expect(t).toContain('你好'); expect(t).toContain('Привет'); expect(r.report.unsupported.size).toBe(0);
  });
  it('rejects non-docx input', async () => { await expect(convertDocx(new Uint8Array([1, 2, 3, 4]), { loadFont })).rejects.toThrow(); });
});
describe('bidi', () => {
  it('orders Hebrew right-to-left; a number after Hebrew sits to its left, digits stay in order (UAX #9)', () => { const s = 'abc אבג 123'; const lv = levelsFor([...s], false); expect(lv).toEqual([0, 0, 0, 0, 1, 1, 1, 1, 2, 2, 2]); const out = reorder([...s].map((ch, i) => ({ ch, level: lv[i] }))).map((a) => a.ch).join(''); expect(out).toBe('abc 123 גבא'); });
});
describe('font preparation', () => {
  it('pads odd-length glyphs so the subsetter works, and leaves clean fonts alone', async () => {
    const bytes = await loadFont('Carlito-Regular.ttf'); const out = await prepareFont(bytes); expect(out.length).toBeGreaterThanOrEqual(bytes.length); expect(needsGlyphPadding(out)).toBe(false);
  });
});
