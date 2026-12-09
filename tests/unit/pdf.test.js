import { describe, it, expect } from 'vitest';
import { PDFDocument, StandardFonts, degrees } from 'pdf-lib';
import * as E from '../../src/engines/pdf-processing/pdf.js';
const pdfjs = await import('pdfjs-dist/legacy/build/pdf.mjs');
const open = (b) => pdfjs.getDocument({ data: new Uint8Array(b), useSystemFonts: true, verbosity: 0 }).promise;
const pagesText = async (b) => { const d = await open(b); const o = []; for (let i = 1; i <= d.numPages; i++) o.push((await (await d.getPage(i)).getTextContent()).items.map((x) => x.str).join(' ')); return o; };
async function make(n, label = 'Page') { const d = await PDFDocument.create(), f = await d.embedFont(StandardFonts.Helvetica); for (let i = 1; i <= n; i++) { const p = d.addPage([300, 400]); p.drawText(`${label} ${i} body`, { x: 40, y: 300, size: 18, font: f }); } return d.save(); }
const png1 = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64');

describe('page ranges', () => {
  it('parses numbers, ranges, open ranges and keeps order', () => {
    expect(E.parsePageRanges('1-3, 5', 10)).toEqual([0, 1, 2, 4]); expect(E.parsePageRanges('8-', 10)).toEqual([7, 8, 9]); expect(E.parsePageRanges('-2', 10)).toEqual([0, 1]); expect(E.parsePageRanges('5,1,5', 10)).toEqual([4, 0]); expect(E.parsePageRanges('5,1', 10, { keepOrder: false })).toEqual([0, 4]); expect(E.parsePageRanges('last', 7)).toEqual([6]);
  });
  it('rejects bad input with helpful messages', () => {
    expect(() => E.parsePageRanges('', 5)).toThrow(/Enter the pages/); expect(() => E.parsePageRanges('abc', 5)).toThrow(/not a valid/); expect(() => E.parsePageRanges('9', 5)).toThrow(/does not exist.*5 pages/); expect(() => E.parsePageRanges('4-2', 5)).toThrow(/backwards/); expect(() => E.parsePageRanges('0', 5)).toThrow(/does not exist/);
  });
  it('groups and every-N', () => { expect(E.parseRangeGroups('1-2, 4', 5).map((g) => g.pages)).toEqual([[0, 1], [3]]); expect(E.everyN(5, 2).map((g) => g.pages)).toEqual([[0, 1], [2, 3], [4]]); expect(E.everyN(2, 1).map((g) => g.label)).toEqual(['page-1', 'page-2']); });
});
describe('merge / split / extract / remove / rotate', () => {
  it('merges in order with all pages and text', async () => { const m = await E.mergePdfs([await make(2, 'A'), await make(3, 'B')]); expect(await E.pageCount(m)).toBe(5); const t = await pagesText(m); expect(t[0]).toContain('A 1'); expect(t[1]).toContain('A 2'); expect(t[2]).toContain('B 1'); expect(t[4]).toContain('B 3'); await expect(E.mergePdfs([await make(1)])).rejects.toThrow(/at least two/); });
  it('splits into the requested groups', async () => { const files = await E.splitPdf(await make(6), E.parseRangeGroups('1-2, 4, 6', 6)); expect(files).toHaveLength(3); expect((await pagesText(files[0].bytes)).map((s) => s.match(/\d/)[0])).toEqual(['1', '2']); expect(await E.pageCount(files[1].bytes)).toBe(1); expect((await pagesText(files[2].bytes))[0]).toContain('Page 6'); });
  it('extract keeps the given order; remove drops pages; cannot remove all', async () => { const src = await make(5); const e = await E.extractPages(src, [3, 0]); expect((await pagesText(e)).map((s) => s.match(/\d/)[0])).toEqual(['4', '1']); const r = await E.removePages(src, [1, 2]); expect((await pagesText(r)).map((s) => s.match(/\d/)[0])).toEqual(['1', '4', '5']); await expect(E.removePages(src, [0, 1, 2, 3, 4])).rejects.toThrow(/every page/); });
  it('rotates selected pages cumulatively', async () => { const src = await make(3); let r = await E.rotatePdf(src, { pages: [1], by: 90 }); let d = await PDFDocument.load(r); expect(d.getPages().map((p) => p.getRotation().angle)).toEqual([0, 90, 0]); r = await E.rotatePdf(r, { by: 270 }); d = await PDFDocument.load(r); expect(d.getPages().map((p) => p.getRotation().angle)).toEqual([270, 0, 270]); });
  it('rejects non-PDF bytes with a friendly message', async () => { await expect(E.loadPdf(new TextEncoder().encode('hello'))).rejects.toThrow(/could not be read as a PDF/); });
});
describe('page numbers', () => {
  it('writes formatted numbers on the right pages, centred at the bottom', async () => {
    const out = await E.addPageNumbers(await make(3), { format: 'Page {n} of {total}', start: 5, pages: [1, 2], sequential: true }); const t = await pagesText(out); expect(t[0]).not.toContain('Page 5'); expect(t[1]).toContain('Page 5 of 6'); expect(t[2]).toContain('Page 6 of 6'); const phys = await E.addPageNumbers(await make(3), { pages: [1, 2], format: 'p{n}' }); const pt = await pagesText(phys); expect(pt[1]).toContain('p2'); expect(pt[2]).toContain('p3'); expect(pt[0]).not.toContain('p1');
    const doc = await open(out); const items = (await (await doc.getPage(2)).getTextContent()).items; const num = items.find((i) => i.str.startsWith('Page 5')); const cx = num.transform[4] + num.width / 2; expect(Math.abs(cx - 150)).toBeLessThan(2); expect(num.transform[5]).toBeLessThan(40);
  });
  it('maps visual positions on rotated pages', () => { expect(E.visualToPage(10, 20, 300, 400, 0)).toEqual({ x: 10, y: 20, angle: 0 }); expect(E.visualToPage(10, 20, 300, 400, 90)).toEqual({ x: 280, y: 10, angle: -90 }); expect(E.visualToPage(10, 20, 300, 400, 180)).toEqual({ x: 290, y: 380, angle: 180 }); expect(E.visualToPage(10, 20, 300, 400, 270)).toEqual({ x: 20, y: 390, angle: 90 }); });
  it('numbers rotated pages without error', async () => { const r = await E.rotatePdf(await make(1), { by: 90 }); const out = await E.addPageNumbers(r, { position: 'top-right' }); expect((await pagesText(out))[0]).toContain('1'); });
});
describe('images and text to PDF', () => {
  it('builds one page per image with the chosen size', async () => { const out = await E.imagesToPdf([{ type: 'png', bytes: png1 }, { type: 'png', bytes: png1 }], { pageSize: 'Letter' }); const d = await PDFDocument.load(out); expect(d.getPageCount()).toBe(2); expect(d.getPage(0).getSize()).toEqual({ width: 612, height: 792 }); const f = await E.imagesToPdf([{ type: 'png', bytes: png1 }], { fit: 'image' }); expect((await PDFDocument.load(f)).getPage(0).getSize()).toEqual({ width: 1, height: 1 }); await expect(E.imagesToPdf([])).rejects.toThrow(); });
  it('wraps and paginates text, reporting unsupported characters', async () => { const long = Array.from({ length: 120 }, (_, i) => `Line ${i} the quick brown fox jumps over the lazy dog`).join('\n'); const r = await E.textToPdf(long + '\n你好 ✓'); expect(r.pages).toBeGreaterThan(2); expect(r.unsupported).toEqual(expect.arrayContaining(['你', '好', '✓'])); const t = (await pagesText(r.bytes)).join(' '); expect(t).toContain('Line 119'); expect(t).toContain('??'); const wide = await E.textToPdf('x'.repeat(400)); expect(wide.pages).toBe(1); const wrapped = (await pagesText(wide.bytes))[0].replace(/\s/g, ''); expect(wrapped.length).toBe(400); });
});
describe('stamp and optimise', () => {
  it('draws an image at the requested spot on rotated and unrotated pages', async () => { const out = await E.stampImage(await make(2), png1, { pages: [0, 1], x: 0.5, y: 0.5, width: 0.2 }); expect(await E.pageCount(out)).toBe(2); expect(out.length).toBeGreaterThan((await make(2)).length); const rot = await E.rotatePdf(await make(1), { by: 90 }); expect(await E.pageCount(await E.stampImage(rot, png1))).toBe(1); });
  it('optimise keeps pages and text', async () => { const o = await E.optimizePdf(await make(3)); expect(await E.pageCount(o)).toBe(3); expect((await pagesText(o))[2]).toContain('Page 3'); });
});

import { itemsToLines, linesToParagraphs, pageText } from '../../src/engines/pdf-processing/text.js';
describe('text extraction', () => {
  const tx = (str, x, y, w = str.length * 6, h = 12) => ({ str, transform: [1, 0, 0, 1, x, y], width: w, height: h });
  it('orders lines top to bottom and words left to right, inserting spaces from gaps', () => {
    const lines = itemsToLines([tx('world', 100, 700), tx('Hello', 40, 700.5), tx('Second', 40, 680), tx('Title', 40, 760)]); expect(lines.map((l) => l.text)).toEqual(['Title', 'Hello world', 'Second']);
  });
  it('does not add a space inside a word split across items', () => { expect(itemsToLines([tx('Hel', 40, 700, 18), tx('lo', 58, 700, 12)])[0].text).toBe('Hello'); });
  it('builds paragraphs from vertical gaps and joins hyphenated line ends', () => {
    const p = linesToParagraphs(itemsToLines([tx('First line of one', 40, 700), tx('continues here', 40, 686), tx('Next para-', 40, 640), tx('graph', 40, 626)])); expect(p).toEqual(['First line of one continues here', 'Next paragraph']);
  });
  it('real pdf: extracts what was drawn', async () => { const d = await PDFDocument.create(), f = await d.embedFont(StandardFonts.Helvetica), pg = d.addPage([300, 300]); pg.drawText('Alpha beta', { x: 20, y: 250, size: 14, font: f }); pg.drawText('Gamma', { x: 20, y: 200, size: 14, font: f }); const doc = await open(await d.save()); const items = (await (await doc.getPage(1)).getTextContent()).items; expect(pageText(items)).toBe('Alpha beta\nGamma'); });
});

import { linesToBlocks } from '../../src/engines/pdf-processing/text.js';
describe('blocks', () => { it('flags large short lines as headings', () => { const l = [{ y: 760, h: 24, text: 'Annual Report' }, { y: 700, h: 11, text: 'Body text starts here' }, { y: 686, h: 11, text: 'and continues.' }, { y: 640, h: 11, text: 'Second paragraph' }]; expect(linesToBlocks(l)).toEqual([{ text: 'Annual Report', heading: true, y: 760 }, { text: 'Body text starts here and continues.', heading: false, y: 700 }, { text: 'Second paragraph', heading: false, y: 640 }]); }); });


import { parseFontName, itemsToRichLines, richBlocks, stripRunning } from '../../src/engines/pdf-processing/text.js';
describe('pdf → word style extraction', () => {
  const item = (str, x, y, size, w) => ({ str, transform: [size, 0, 0, size, x, y], width: w ?? str.length * size * 0.5, height: size });
  const info = (i) => (i.fontName === 'b' ? { family: 'Calibri', bold: true, italic: false } : { family: 'Cambria', bold: false, italic: false });
  it('parses PDF font names', () => { expect(parseFontName('ABCDEF+Calibri-BoldItalic')).toEqual({ family: 'Calibri', bold: true, italic: true }); expect(parseFontName('TimesNewRomanPS-BoldMT')).toMatchObject({ bold: true, family: 'Times New Roman' }); expect(parseFontName('g_d0_f1').family).toBe(''); });
  it('keeps run style, centres titles, indents and turns bullets into list paragraphs', () => {
    const items = [{ ...item('Annual Report', 228, 740, 24), fontName: 'b' }, ...[0, 1, 2, 3].map((k) => ({ ...item(`Body line number ${k} of ordinary text here`, 72, 700 - k * 14, 11, 280), fontName: 'r' })), { ...item('•', 90, 600, 11, 5), fontName: 'r' }, { ...item('First point', 104, 600, 11, 60), fontName: 'r' }, { ...item('•', 90, 586, 11, 5), fontName: 'r' }, { ...item('Second point', 104, 586, 11, 70), fontName: 'r' }];
    const blocks = richBlocks(itemsToRichLines(items, info), 612); expect(blocks[0]).toMatchObject({ text: 'Annual Report', heading: true, align: 'center', size: 24 }); expect(blocks[0].runs[0]).toMatchObject({ family: 'Calibri', bold: true });
    expect(blocks[1].text).toBe('Body line number 0 of ordinary text here Body line number 1 of ordinary text here Body line number 2 of ordinary text here Body line number 3 of ordinary text here'); expect(blocks.filter((b) => b.bullet).map((b) => b.text)).toEqual(['First point', 'Second point']);
  });
  it('detects repeated header/footer lines and page numbers', () => {
    const page = (n) => ({ h: 792, lines: [{ y: 770, h: 9, x0: 72, x1: 200, runs: [{ text: 'ACME Corp', size: 9 }], text: 'ACME Corp' }, { y: 400, h: 11, x0: 72, x1: 300, runs: [{ text: `Body ${n}`, size: 11 }], text: `Body ${n}` }, { y: 30, h: 9, x0: 300, x1: 310, runs: [{ text: String(n), size: 9 }], text: String(n) }] });
    const r = stripRunning([page(1), page(2), page(3)]); expect(r.header[0].text).toBe('ACME Corp'); expect(r.pageNumber).toBe(true); expect(r.pages.map((p) => p.map((l) => l.text))).toEqual([['Body 1'], ['Body 2'], ['Body 3']]);
  });
});

describe('page number range', () => {
  const run = async (n, from, to, startNo) => { const r = E.resolveNumbering({ from, to, start: startNo, pageCount: n }); const out = await E.addPageNumbers(await make(n, 'P'), { start: r.start, pages: r.idx, sequential: true, total: r.last }); return (await pagesText(out)).map((t, i) => t.replace(/P \d+ body/, '').trim() || null); };
  it('example: 10 pages, start page 3, number 1 → pages 1-2 untouched, p3=1, p4=2, p10=8', async () => { const t = await run(10, 3, 10, 1); expect(t[0]).toBeNull(); expect(t[1]).toBeNull(); expect(t[2]).toBe('1'); expect(t[3]).toBe('2'); expect(t[9]).toBe('8'); });
  it('custom start number and end page', async () => { const t = await run(10, 2, 6, 10); expect(t.map((x) => x)).toEqual([null, '10', '11', '12', '13', '14', null, null, null, null]); });
  it('single page, start number 0, and whole document', async () => { expect((await run(4, 4, 4, 0))).toEqual([null, null, null, '0']); expect(await run(3, 1, 3, 1)).toEqual(['1', '2', '3']); });
  it('{total} is the last number shown', async () => { const r = E.resolveNumbering({ from: 3, to: 10, start: 1, pageCount: 10 }); const out = await E.addPageNumbers(await make(10, 'P'), { format: '{n} of {total}', start: 1, pages: r.idx, sequential: true, total: r.last }); expect((await pagesText(out))[9]).toContain('8 of 8'); });
  it('validates ranges and numbers', () => {
    const v = (o) => () => E.resolveNumbering({ from: 1, to: 10, start: 1, pageCount: 10, ...o });
    expect(v({ from: 0 })).toThrow(/between 1 and 10/); expect(v({ from: 11 })).toThrow(/Start page/); expect(v({ to: 11 })).toThrow(/End page/); expect(v({ from: 5, to: 4 })).toThrow(/before the start/); expect(v({ from: '' })).toThrow(/whole number/); expect(v({ from: '2.5' })).toThrow(/whole number/); expect(v({ start: -1 })).toThrow(/between 0/); expect(v({ start: 'abc' })).toThrow(/whole number/); expect(v({ start: 1e7 })).toThrow(/999999/); expect(v({})).not.toThrow();
  });
  it('preview uses the same drawing as the download', async () => {
    const src = await make(5, 'P'), r = E.resolveNumbering({ from: 2, to: 4, start: 7, pageCount: 5 }), opts = { format: 'Page {n}', position: 'top-right', size: 14 };
    const full = await E.addPageNumbers(src, { ...opts, start: r.start, pages: r.idx, sequential: true, total: r.last }), pv = await E.previewNumberedPage(src, 2, opts, r), prevOff = await E.previewNumberedPage(src, 0, opts, r);
    const items = async (b, pn) => (await (await (await open(b)).getPage(pn)).getTextContent()).items.filter((i) => i.str.startsWith('Page ')).map((i) => [i.str, Math.round(i.transform[4]), Math.round(i.transform[5])]);
    expect(pv.label).toBe(8); expect(await items(pv.bytes, 1)).toEqual(await items(full, 3)); expect(prevOff.label).toBeNull(); expect(await items(prevOff.bytes, 1)).toEqual([]);
  });
});
