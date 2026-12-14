// Real PDFs generated with the bundled fonts, then read back with pdf.js (text + glyph positions) and checked for embedded fonts.
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { PDFDocument } from 'pdf-lib';
import { textToPdf } from '../../src/engines/pdf-processing/pdf.js';
import { buildDocumentPdf } from '../../src/engines/pdf-processing/docgen.js';
import { levelsFor, reorder, baseDirection } from '../../src/engines/docx-render/bidi.js';
const pdfjs = await import('pdfjs-dist/legacy/build/pdf.mjs');
const loadFont = async (f) => new Uint8Array(fs.readFileSync(new URL('../../public/fonts/' + f, import.meta.url)));
const items = async (b) => { const d = await pdfjs.getDocument({ data: new Uint8Array(b), useSystemFonts: true, verbosity: 0 }).promise, out = []; for (let i = 1; i <= d.numPages; i++) out.push((await (await d.getPage(i)).getTextContent()).items.filter((x) => x.str.trim()).map((x) => ({ s: x.str, x: x.transform[4], y: x.transform[5] }))); return out; };
const norm = (s) => s.replace(/\u064a/g, '\u06cc').replace(/\u0643/g, '\u06a9').replace(/\u06c1/g, '\u0647').replace(/\u06d2/g, '\u06cc'); // pdf.js maps some Arabic/Urdu look-alike letters to their Arabic code points
const text = async (b) => norm((await items(b)).flat().map((i) => i.s).join('\n'));
const fontNames = async (b) => { const d = await PDFDocument.load(b), names = new Set(); for (const [, o] of d.context.enumerateIndirectObjects()) { const n = o.get?.(d.context.obj('BaseFont')); if (n) names.add(String(n)); } return [...names]; };

describe('bidi (UAX #9 rules)', () => {
  const vis = (s, rtl) => reorder([...s].map((ch, i) => ({ ch, level: levelsFor([...s], rtl)[i] }))).map((a) => a.ch).join('');
  it('first strong letter decides the paragraph direction, digits do not', () => { expect(baseDirection('123 مرحبا')).toBe(true); expect(baseDirection('123 abc')).toBe(false); expect(baseDirection('  ')).toBe(false); });
  it('keeps numbers left-to-right inside right-to-left text', () => { expect(vis('אבג 123 דהו', true)).toBe('והד 123 גבא'); });
  it('handles number separators and Persian/Arabic-Indic digits', () => { expect(vis('אב 1,234.5 גד', true)).toBe('דג 1,234.5 בא'); expect(vis('ابج ۱۲۳ دهو', true)).toBe('وهد ۱۲۳ جبا'); });
});

describe('Text to PDF with Unicode', () => {
  it('keeps the standard fonts (no embedded font, same size class) for Latin text', async () => {
    const r = await textToPdf('Café ünïcode — “quotes” €5', { loadFont }); expect(r.unicode).toBe(false); expect(r.unsupported).toEqual([]);
    expect((await fontNames(r.bytes)).join()).toContain('Helvetica'); expect(r.bytes.length).toBeLessThan(5000); expect(await text(r.bytes)).toContain('Café ünïcode');
  });
  it('without a font loader non-Latin text still falls back to “?” and is reported', async () => { const r = await textToPdf('你好'); expect(r.unsupported).toEqual(['你', '好']); expect(await text(r.bytes)).toContain('??'); });
  it('draws accented European, Greek, Cyrillic, Chinese, Japanese, Hebrew, Thai, Hindi, Arabic, Urdu and Persian text without “?”', async () => {
    const lines = ['Zoë Müller — Łódź — Çağrı', 'Привет, мир', 'Ελληνικά', '你好，世界 繁體中文', 'こんにちは', 'שלום עולם', 'สวัสดีชาวโลก', 'नमस्ते दुनिया', 'مرحبا بالعالم', 'میرا نام احمد ہے', 'سلام دنیا'];
    const r = await textToPdf(lines.join('\n'), { loadFont }); expect(r.unicode).toBe(true); expect(r.unsupported).toEqual([]);
    const t = await text(r.bytes); expect(t).not.toContain('?'); for (const w of ['Zoë', 'Привет', 'Ελληνικά', '你好', 'こんにちは', 'สวัสดี', 'مرحبا بالعالم', 'میرا نام احمد ہے', 'سلام دنیا', 'नमस्ते']) expect(t.replace(/[\s\u0000-\u001f]/g, '')).toContain(norm(w).replace(/\s/g, ''));
    const names = (await fontNames(r.bytes)).join(' '); expect(names).toMatch(/Arabic/); expect(names).toMatch(/Devanagari/); expect(names).toMatch(/SC|CJK/); expect(r.bytes.length).toBeLessThan(900000);
  });
  it('right-aligns right-to-left paragraphs and orders mixed text visually', async () => {
    const r = await textToPdf('hello\nمرحبا بالعالم\nA: مرحبا 123 B', { loadFont, margin: 50 }), [p] = await items(r.bytes);
    const ltr = p.find((i) => i.s.startsWith('hello')), rtl = p.find((i) => i.s.includes('مرحبا بالعالم')); expect(ltr.x).toBeCloseTo(50, 0); expect(rtl.x).toBeGreaterThan(300);
    const line = p.filter((i) => Math.abs(i.y - p[p.length - 1].y) < 1).sort((a, b) => a.x - b.x).map((i) => i.s.trim()).filter(Boolean); expect(line[0]).toMatch(/^A:/); expect(line.at(-1)).toBe('B'); expect(line.join(' ')).toContain('123');
    expect(line.indexOf('مرحبا') > line.findIndex((s) => s.includes('123'))).toBe(true); // number sits to the left of the Arabic word (reading order: Arabic, then number)
  });
  it('wraps long right-to-left text and long non-Latin text across pages', async () => {
    const para = Array.from({ length: 60 }, (_, i) => `السطر رقم ${i + 1} من النص العربي الطويل لاختبار الالتفاف`).join(' '), cjk = '中文字符'.repeat(400);
    const r = await textToPdf(para + '\n' + cjk, { loadFont, size: 14 }); expect(r.pages).toBeGreaterThan(2); const pg = await items(r.bytes), xs = pg.flat().map((i) => i.x); expect(Math.min(...xs)).toBeGreaterThanOrEqual(50);
    expect((await text(r.bytes)).replace(/\s/g, '')).toContain('中文字符中文字符');
  });
  it('reports scripts no bundled font covers (Korean, Bengali) and still produces a valid PDF', async () => {
    const r = await textToPdf('Hello 한국어 বাংলা Привет', { loadFont }); expect(r.unsupported.join('')).toContain('한'); expect(r.unsupported.join('')).toContain('ব'); const t = await text(r.bytes); expect(t).toContain('Привет'); expect(t).toContain('?');
  });
  it('handles Arabic-Indic and Persian digits in right-to-left text', async () => { const r = await textToPdf('الفاتورة رقم ١٢٣ والمبلغ ۴۵۶', { loadFont }); expect(r.unsupported).toEqual([]); const t = await text(r.bytes); expect(t).toContain('١٢٣'); expect(t).toContain('۴۵۶'); });
  it('respects the font, size and page options on the Unicode path', async () => { const r = await textToPdf('Привет мир', { loadFont, font: 'TimesRoman', size: 20, pageSize: 'Letter', title: 'Тест' }), d = await PDFDocument.load(r.bytes); expect(d.getPage(0).getSize().width).toBeCloseTo(612, 0); expect(d.getTitle()).toBe('Тест'); });
});

describe('Invoice / receipt PDFs with Unicode', () => {
  const base = { kind: 'invoice', number: 'INV-1', date: '2026-01-01', due: '2026-01-31', currency: 'USD', taxPct: 10, from: { name: 'Acme', address: '1 Main St' }, to: { name: 'Bob', address: '2 High St' }, items: [{ desc: 'Widget', qty: 2, price: 50 }], notes: 'Thanks' };
  it('Latin invoices keep the standard fonts', async () => { const r = await buildDocumentPdf(base, { loadFont }); expect(r.unicode).toBe(false); expect(r.bytes.length).toBeLessThan(8000); const t = await text(r.bytes); expect(t).toContain('$110.00'); expect(t).toContain('INVOICE'); });
  it('draws Arabic, Urdu, Hindi, Chinese and accented names, items and notes', async () => {
    const doc = { ...base, currency: 'INR', from: { name: 'شركة النور', address: 'الرياض\nالهاتف 0501234567' }, to: { name: 'Zoë Müller 北京', address: 'کراچی، پاکستان' }, items: [{ desc: 'خدمات استشارية', qty: 2, price: 1500 }, { desc: 'हिंदी सेवा', qty: 1, price: 99.5 }, { desc: '中文服务 café', qty: 3, price: 20 }], notes: 'شكراً. धन्यवाद। 谢谢！' };
    const r = await buildDocumentPdf(doc, { loadFont }); expect(r.unicode).toBe(true); expect(r.unsupported).toEqual([]); const t = await text(r.bytes);
    for (const w of ['شركة النور', 'کراچی، پاکستان', 'خدمات استشارية', 'सेवा', '中文服务', 'café', 'Zoë', '3,000.00', 'INVOICE']) expect(t.replace(/[\s\u0000-\u001f]/g, '')).toContain(norm(w).replace(/\s/g, '')); expect(t).not.toContain('?');
  });
  it('reports unsupported characters instead of hiding them and paginates long item lists', async () => {
    const items2 = Array.from({ length: 60 }, (_, i) => ({ desc: i === 0 ? '한국어 بند' : `بند رقم ${i}`, qty: 1, price: 10 })); const r = await buildDocumentPdf({ ...base, items: items2, kind: 'receipt' }, { loadFont });
    expect(r.unsupported.join('')).toContain('한'); expect((await items(r.bytes)).length).toBeGreaterThan(1); expect(await text(r.bytes)).toContain('RECEIPT');
  });
});
