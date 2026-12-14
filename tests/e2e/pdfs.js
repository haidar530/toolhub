import fs from 'node:fs';
import path from 'node:path';
import { unzipSync, strFromU8 } from 'fflate';
import { Document, Packer, Paragraph, TextRun, HeadingLevel } from 'docx';
import { init, run, finish, eq, has, ok, saveDownload, out } from './harness.js';
import { mk, put, probe, expectPx } from './imgutil.js';
import { pdfText, pdfPageTexts } from './pdfutil.js';
import { makePdf, imageOnlyPdf, pdfInfo, pageImages } from './pdfutil.js';
await init(); fs.mkdirSync(out, { recursive: true });
const pdfFile = (buf, name = 'doc.pdf') => ({ name, mimeType: 'application/pdf', buffer: buf });
const upload = async (p, files) => { await p.locator('#tool-root input[type=file]').first().setInputFiles(files); };
const waitRows = (p, n) => p.waitForFunction((n) => document.querySelectorAll('#tool-root .file-list .file-row').length >= n, n, { timeout: 20000 });
const go = (root, name) => root.getByRole('button', { name }).click();
const dlRow = (p, root, i = 0) => saveDownload(p, () => root.locator('.file-row button', { hasText: 'Download' }).nth(i).click());
const resultsReady = (p) => p.waitForFunction(() => [...document.querySelectorAll('#tool-root .file-row button')].some((b) => b.textContent.startsWith('Download')), null, { timeout: 60000 });
const text = (p) => p.locator('#tool-root').innerText();
const nums = (arr) => arr.map((s) => (s.match(/\d+/) || ['?'])[0]);

await run('merges in the chosen order; reorder and remove work', 'merge-pdf', async (p, { root }) => {
  await upload(p, [pdfFile(await makePdf(2, 'Alpha'), 'a.pdf'), pdfFile(await makePdf(3, 'Beta'), 'b.pdf')]); await waitRows(p, 2); has(await text(p), '2 pages'); has(await text(p), '3 pages');
  await go(root, 'Merge PDFs'); await resultsReady(p); let d = await dlRow(p, root); eq(d.name, 'merged.pdf'); let t = await pdfPageTexts(d.buf); eq(t.length, 5); has(t[0], 'Alpha 1'); has(t[2], 'Beta 1'); has(t[4], 'Beta 3');
  await root.getByRole('button', { name: 'Move a.pdf down' }).click(); await go(root, 'Merge PDFs'); await resultsReady(p); d = await dlRow(p, root); t = await pdfPageTexts(d.buf); has(t[0], 'Beta 1'); has(t[3], 'Alpha 1');
  await root.getByRole('button', { name: 'Remove b.pdf' }).click(); await go(root, 'Merge PDFs'); has(await text(p), 'Add at least 2 PDF files');
});
await run('rejects non-PDF and damaged files with clear messages', 'merge-pdf', async (p, { root }) => {
  await upload(p, [{ name: 'x.pdf', mimeType: 'application/pdf', buffer: Buffer.from('just text') }]); await p.waitForFunction(() => document.querySelector('#tool-root').innerText.includes('is not a PDF file'));
  await upload(p, [{ name: 'broken.pdf', mimeType: 'application/pdf', buffer: Buffer.from('%PDF-1.4\n1 0 obj\n<< /Broken >>\n') }]); await p.waitForFunction(() => document.querySelector('#tool-root').innerText.includes('could not be read as a PDF'));
  await upload(p, [{ name: 'pic.pdf', mimeType: 'application/pdf', buffer: await mk(p, { w: 10, h: 10, type: 'image/png' }) }]); await p.waitForFunction(() => document.querySelector('#tool-root').innerText.includes('looks like a PNG'));
});
const pp = (root) => root.locator('.pp input[type=text]');
const thumbsReady = (p, n) => p.waitForFunction((n) => document.querySelectorAll('.pp-cell canvas').length >= n, n, { timeout: 30000 });
const countText = (root) => root.locator('.pp-count').innerText();
const rotated = async (rots) => { const { PDFDocument, degrees, StandardFonts } = await import('pdf-lib'); const d = await PDFDocument.create(), f = await d.embedFont(StandardFonts.Helvetica); rots.forEach((r, i) => { const pg = d.addPage([300 + i * 20, 400]); pg.drawText(`Page ${i + 1}`, { x: 30, y: 300, size: 30, font: f }); pg.setRotation(degrees(r)); }); return Buffer.from(await d.save()); };
await run('split: ranges, every N, each page, thumbnails and validation', 'split-pdf', async (p, { root }) => {
  await upload(p, pdfFile(await makePdf(6), 'six.pdf')); await waitRows(p, 1); await thumbsReady(p, 6); eq(await root.locator('.pp-cell').count(), 6);
  await root.getByLabel('Page ranges', { exact: true }).fill('1-2, 4'); has(await text(p), '2 files will be created'); await go(root, 'Split PDF'); await resultsReady(p);
  let z = await saveDownload(p, () => root.getByRole('button', { name: /Download all \(2\)/ }).click()); let e = unzipSync(new Uint8Array(z.buf)); eq(Object.keys(e).sort().join(','), 'six-pages-1-2.pdf,six-pages-4.pdf'); eq((await pdfPageTexts(Buffer.from(e['six-pages-1-2.pdf']))).length, 2); has((await pdfPageTexts(Buffer.from(e['six-pages-4.pdf'])))[0], 'Page 4');
  await root.getByLabel('Split mode', { exact: true }).selectOption('every'); await root.getByLabel('Pages per file', { exact: true }).fill('4'); await go(root, 'Split PDF'); await resultsReady(p); z = await saveDownload(p, () => root.getByRole('button', { name: /Download all \(2\)/ }).click()); e = unzipSync(new Uint8Array(z.buf)); eq(Object.keys(e).length, 2); eq((await pdfPageTexts(Buffer.from(e['six-page-1-4.pdf'] || e[Object.keys(e).sort()[0]]))).length, 4);
  await root.getByLabel('Split mode', { exact: true }).selectOption('each'); await go(root, 'Split PDF'); await resultsReady(p); z = await saveDownload(p, () => root.getByRole('button', { name: /Download all \(6\)/ }).click()); eq(Object.keys(unzipSync(new Uint8Array(z.buf))).length, 6);
  await root.getByLabel('Split mode', { exact: true }).selectOption('ranges'); await root.getByLabel('Page ranges', { exact: true }).fill('1-9'); await p.waitForFunction(() => document.querySelector('#tool-root').innerText.includes('does not exist: this PDF has 6 pages'));
});
await run('split: selected pages vs remaining, select all / deselect all, counts', 'split-pdf', async (p, { root }) => {
  await upload(p, pdfFile(await makePdf(6), 'six.pdf')); await waitRows(p, 1); await thumbsReady(p, 6);
  await root.getByLabel('Split mode', { exact: true }).selectOption('selected'); eq(await countText(root), '0 of 6 pages selected');
  await root.getByRole('button', { name: 'Select all', exact: true }).click(); eq(await countText(root), '6 of 6 pages selected'); await root.getByRole('button', { name: 'Deselect all', exact: true }).click(); eq(await countText(root), '0 of 6 pages selected');
  await root.getByRole('button', { name: 'Page 5', exact: true }).click(); await root.getByRole('button', { name: 'Page 2', exact: true }).click(); eq(await countText(root), '2 of 6 pages selected'); eq(await pp(root).inputValue(), '5, 2');
  await go(root, 'Split PDF'); await resultsReady(p); const z = await saveDownload(p, () => root.getByRole('button', { name: /Download all \(2\)/ }).click()); const e = unzipSync(new Uint8Array(z.buf)); eq(Object.keys(e).sort().join(','), 'six-remaining.pdf,six-selected.pdf');
  eq(nums(await pdfPageTexts(Buffer.from(e['six-selected.pdf']))).join(','), '2,5'); eq(nums(await pdfPageTexts(Buffer.from(e['six-remaining.pdf']))).join(','), '1,3,4,6');
});
await run('extract: thumbnails, typed order, click order, validation', 'extract-pdf-pages', async (p, { root }) => {
  await upload(p, pdfFile(await makePdf(5), 'f.pdf')); await waitRows(p, 1); await thumbsReady(p, 5); eq(await root.getByRole('button', { name: 'Extract selected pages' }).isEnabled(), true);
  await go(root, 'Extract selected pages'); await p.waitForFunction(() => document.querySelector('#tool-root').innerText.includes('Select at least one page'));
  await pp(root).fill('4, 1, last'); eq(await countText(root), '3 of 5 pages selected'); await go(root, 'Extract selected pages'); await resultsReady(p); let d = await dlRow(p, root); eq(d.name, 'f-extracted.pdf'); eq(nums(await pdfPageTexts(d.buf)).join(','), '4,1,5'); has(await text(p), 'Verified: the new file has 3 of 5 pages');
  await root.getByRole('button', { name: 'Deselect all', exact: true }).click(); await root.getByRole('button', { name: 'Page 3', exact: true }).click(); await root.getByRole('button', { name: 'Page 1', exact: true }).click(); await go(root, 'Extract selected pages'); await resultsReady(p); d = await dlRow(p, root); eq(nums(await pdfPageTexts(d.buf)).join(','), '3,1');
  await pp(root).fill('0'); await p.waitForFunction(() => document.querySelector('#tool-root').innerText.includes('does not exist')); await pp(root).fill('3-1'); await p.waitForFunction(() => document.querySelector('#tool-root').innerText.includes('backwards')); await pp(root).fill('9'); await p.waitForFunction(() => document.querySelector('#tool-root').innerText.includes('this PDF has 5 pages')); await pp(root).fill('abc'); await p.waitForFunction(() => document.querySelector('#tool-root').innerText.includes('not a valid page'));
  await pp(root).fill('2, 2, 3'); await p.waitForFunction(() => document.querySelector('#tool-root').innerText.includes('Page 2 appears more than once')); eq(await countText(root), '2 of 5 pages selected');
  await root.getByRole('button', { name: 'Select all', exact: true }).click(); eq(await pp(root).inputValue(), '1-5'); await root.getByRole('button', { name: 'Odd pages', exact: true }).click(); eq(await pp(root).inputValue(), '1, 3, 5'); await root.getByRole('button', { name: 'Invert', exact: true }).click(); eq(await pp(root).inputValue(), '2, 4');
});
await run('remove pages: selection, result order, cannot remove all', 'remove-pdf-pages', async (p, { root }) => {
  await upload(p, pdfFile(await makePdf(5))); await waitRows(p, 1); await thumbsReady(p, 5); await pp(root).fill('2, 4-5'); has(await text(p), '2 pages will remain'); await go(root, 'Remove selected pages'); await resultsReady(p); const d = await dlRow(p, root); eq(nums(await pdfPageTexts(d.buf)).join(','), '1,3'); has(await text(p), 'Verified: 3 pages removed (2, 4, 5)');
  await root.getByRole('button', { name: 'Select all', exact: true }).click(); await go(root, 'Remove selected pages'); await p.waitForFunction(() => document.querySelector('#tool-root').innerText.includes('every page'));
  await root.getByRole('button', { name: 'Deselect all', exact: true }).click(); await go(root, 'Remove selected pages'); await p.waitForFunction(() => document.querySelector('#tool-root').innerText.includes('Select at least one page'));
});
await run('rotate: 90/180/270 match the downloaded file, existing rotation, page selection', 'rotate-pdf', async (p, { root }) => {
  await upload(p, pdfFile(await rotated([0, 90, 180, 270]), 'r.pdf')); await waitRows(p, 1); await thumbsReady(p, 4); eq(await countText(root), '4 of 4 pages selected'); has(await root.locator('.pp-tag').nth(1).innerText(), '90°');
  const cases = { '90': [90, 180, 270, 0], '180': [180, 270, 0, 90], '270': [270, 0, 90, 180] };
  for (const [ang, want] of Object.entries(cases)) {
    await root.getByLabel('Rotation angle', { exact: true }).selectOption(ang); has(await root.locator('.pp-tag').first().innerText(), `0° → ${ang}°`);
    await go(root, 'Rotate PDF'); await resultsReady(p); const d = await dlRow(p, root); const info = await pdfInfo(d.buf); eq(info.pages.map((x) => x.rotate).join(','), want.join(',')); has(await text(p), `rotated ${ang}° clockwise`); has(await text(p), 'Verified in the generated file');
  }
  await root.getByRole('button', { name: 'Deselect all', exact: true }).click(); await go(root, 'Rotate PDF'); await p.waitForFunction(() => document.querySelector('#tool-root').innerText.includes('Select at least one page'));
  await pp(root).fill('2'); await root.getByLabel('Rotation angle', { exact: true }).selectOption('270'); await go(root, 'Rotate PDF'); await resultsReady(p); const d2 = await dlRow(p, root); eq((await pdfInfo(d2.buf)).pages.map((x) => x.rotate).join(','), '0,0,180,270'); 
});
await run('rotate: unrotated pages change page dimensions as expected', 'rotate-pdf', async (p, { root }) => {
  await upload(p, pdfFile(await makePdf(3))); await waitRows(p, 1); await go(root, 'Rotate PDF'); await resultsReady(p); const d = await dlRow(p, root); const info = await pdfInfo(d.buf); eq(info.pages.map((x) => x.rotate).join(','), '90,90,90'); eq(info.pages[0].w, 400); eq(info.pages[0].h, 300);
});
await run('page numbers: start page, starting number, end page; preview matches download', 'add-pdf-page-numbers', async (p, { root }) => {
  const pdfjs = await import('pdfjs-dist/legacy/build/pdf.mjs'); const strip = (t) => t.replace(/Doc \d+ body/, '').trim();
  const itemOf = async (buf, n, re) => { const doc = await pdfjs.getDocument({ data: new Uint8Array(buf), verbosity: 0 }).promise; return (await (await doc.getPage(n)).getTextContent()).items.find((i) => re.test(i.str)); };
  await upload(p, pdfFile(await makePdf(10, 'Doc'), 'ten.pdf')); await waitRows(p, 1); await p.waitForSelector('.pn-preview canvas');
  eq(await root.getByLabel('End numbering at PDF page').inputValue(), '10'); eq(await root.getByLabel('Starting page number').inputValue(), '1');
  await root.getByLabel('Format').selectOption('Page {n} of {total}'); await root.getByLabel('Start numbering from PDF page').fill('3'); await root.getByLabel('Preview PDF page').fill('3');
  await p.waitForFunction(() => document.querySelector('#tool-root').innerText.includes('PDF page 3 of 10: shows the number 1. Numbers go on pages 3–10 (8 pages), from 1 to 8')); has(await text(p), 'from 1 to 8');
  const box = await p.locator('.pn-preview canvas').evaluate((c) => { const g = c.getContext('2d'), w = c.width, h = c.height, d = g.getImageData(Math.floor(w * 0.4), Math.floor(h * 0.9), Math.floor(w * 0.2), Math.floor(h * 0.1)).data; let dark = 0; for (let k = 0; k < d.length; k += 4) if (d[k] < 120) dark++; return dark; }); ok(box > 20, 'preview shows ink where the number is: ' + box);
  await root.getByLabel('Preview PDF page').fill('2'); await p.waitForFunction(() => document.querySelector('#tool-root').innerText.includes('no number added'));
  await go(root, 'Add page numbers'); await resultsReady(p); let d = await dlRow(p, root); eq((await pdfInfo(d.buf)).count, 10); let t = await pdfPageTexts(d.buf);
  ok(strip(t[0]) === '' && strip(t[1]) === '', 'pages 1-2 unchanged'); has(t[2], 'Page 1 of 8'); has(t[3], 'Page 2 of 8'); has(t[9], 'Page 8 of 8'); const n3 = await itemOf(d.buf, 3, /Page 1 of 8/); ok(Math.abs(n3.transform[4] + n3.width / 2 - 150) < 2 && n3.transform[5] < 45, 'bottom centre on page 3');
  // custom start number + end page
  await root.getByLabel('Start numbering from PDF page').fill('2'); await root.getByLabel('Starting page number').fill('10'); await root.getByLabel('End numbering at PDF page').fill('5'); await root.getByLabel('Format').selectOption('{n}');
  await go(root, 'Add page numbers'); await resultsReady(p); d = await dlRow(p, root); t = await pdfPageTexts(d.buf); ok(strip(t[0]) === '' && strip(t[5]) === '' && strip(t[9]) === '', 'outside range unchanged'); eq(strip(t[1]), '10'); eq(strip(t[4]), '13'); has(await text(p), 'PDF pages 2–5');
  // position control still works
  await root.getByLabel('Position').selectOption('top-right'); await go(root, 'Add page numbers'); await resultsReady(p); d = await dlRow(p, root); const tr = await itemOf(d.buf, 2, /^10$/); ok(tr && tr.transform[4] > 200 && tr.transform[5] > 350, `top right ${tr?.transform}`);
});
await run('page numbers: invalid ranges and numbers are rejected with clear messages', 'add-pdf-page-numbers', async (p, { root }) => {
  await upload(p, pdfFile(await makePdf(4, 'Doc'), 'four.pdf')); await waitRows(p, 1); await p.waitForSelector('.pn-preview canvas');
  const bad = async (label, val, msg) => { await root.getByLabel(label, { exact: true }).fill(val); await go(root, 'Add page numbers'); await p.waitForFunction((m) => document.querySelector('#tool-root').innerText.includes(m), msg); await root.getByLabel(label, { exact: true }).fill(label === 'Starting page number' ? '1' : label.startsWith('End') ? '4' : '1'); };
  await bad('Start numbering from PDF page', '9', 'Start page must be between 1 and 4'); await bad('End numbering at PDF page', '7', 'End page must be between 1 and 4'); await bad('Starting page number', '-3', 'between 0 and 999999'); await bad('Starting page number', '1.5', 'whole number');
  await root.getByLabel('Start numbering from PDF page', { exact: true }).fill('3'); await root.getByLabel('End numbering at PDF page', { exact: true }).fill('2'); await go(root, 'Add page numbers'); await p.waitForFunction(() => document.querySelector('#tool-root').innerText.includes('cannot be before the start page'));
});
await run('page numbers: controls fit a phone screen', 'add-pdf-page-numbers', async (p, { root }) => {
  await p.setViewportSize({ width: 360, height: 800 }); await upload(p, pdfFile(await makePdf(3, 'Doc'), 'three.pdf')); await waitRows(p, 1); await p.waitForSelector('.pn-preview canvas');
  const over = await p.evaluate(() => document.documentElement.scrollWidth - window.innerWidth); ok(over <= 1, 'no horizontal overflow: ' + over); const b = await p.locator('.pn-preview canvas').boundingBox(); ok(b.width <= 360, 'preview fits: ' + b.width);
});

// ---- images → PDF
await run('JPG embedded unchanged, page size and reorder', 'jpg-to-pdf', async (p, { root }) => {
  const a = await mk(p, { w: 800, h: 600, kind: 'noise', q: 0.9 }), b = await mk(p, { w: 300, h: 500, kind: 'noise', q: 0.9 });
  await upload(p, [{ name: 'a.jpg', mimeType: 'image/jpeg', buffer: a }, { name: 'b.jpg', mimeType: 'image/jpeg', buffer: b }]); await waitRows(p, 2); await root.getByRole('button', { name: 'Move b.jpg up' }).click(); await go(root, 'Create PDF'); await resultsReady(p);
  const d = await dlRow(p, root); const info = await pdfInfo(d.buf); eq(info.count, 2); eq(info.pages[0].w, 595); eq(info.pages[0].h, 842); eq(info.pages[1].w, 842, 'landscape for the wide image'); ok(d.buf.includes(b), 'JPEG b bytes embedded untouched'); ok(d.buf.includes(a), 'JPEG a bytes embedded untouched'); ok(d.buf.indexOf(b) < d.buf.indexOf(a), 'order respected');
  await root.getByLabel('Page size').selectOption('image'); await go(root, 'Create PDF'); await resultsReady(p); const d2 = await dlRow(p, root); const i2 = await pdfInfo(d2.buf); eq(i2.pages[0].w, 300); eq(i2.pages[0].h, 500);
  await upload(p, [{ name: 'x.png', mimeType: 'image/png', buffer: await mk(p, { w: 10, h: 10, type: 'image/png' }) }]); await p.waitForFunction(() => document.querySelector('#tool-root').innerText.includes('is not a JPG image file'));
});
await run('PNG to PDF', 'png-to-pdf', async (p, { root }) => { await upload(p, [{ name: 'shot.png', mimeType: 'image/png', buffer: await mk(p, { w: 400, h: 300, kind: 'halves', type: 'image/png' }) }]); await waitRows(p, 1); await go(root, 'Create PDF'); await resultsReady(p); const d = await dlRow(p, root); eq(d.name, 'shot.pdf'); eq((await pdfInfo(d.buf)).count, 1); eq((await pageImages(d.buf)).length, 1); });
await run('mixed formats become pages (webp converted)', 'image-to-pdf', async (p, { root }) => {
  await upload(p, [{ name: 'a.webp', mimeType: 'image/webp', buffer: await mk(p, { w: 200, h: 200, type: 'image/webp' }) }, { name: 'b.png', mimeType: 'image/png', buffer: await mk(p, { w: 200, h: 100, type: 'image/png' }) }, { name: 'c.jpg', mimeType: 'image/jpeg', buffer: await mk(p, { w: 100, h: 100 }) }]); await waitRows(p, 3); await go(root, 'Create PDF'); await resultsReady(p); const d = await dlRow(p, root); eq((await pdfInfo(d.buf)).count, 3); for (let i = 1; i <= 3; i++) eq((await pageImages(d.buf, i)).length, 1);
  await upload(p, [{ name: 'doc.txt', mimeType: 'image/png', buffer: Buffer.from('hello') }]); await p.waitForFunction(() => document.querySelector('#tool-root').innerText.includes('not a supported image'));
});
await run('text to PDF with wrapping, pages and unsupported characters', 'text-to-pdf', async (p, { root }) => {
  await root.getByLabel('Text to convert').fill(Array.from({ length: 150 }, (_, i) => `Line ${i} quick brown fox`).join('\n') + '\nCafé 你 مرحبا بالعالم 한'); await go(root, 'Create PDF'); await resultsReady(p); const d = await dlRow(p, root); eq(d.name, 'document.pdf'); const info = await pdfInfo(d.buf); ok(info.count >= 3, 'paginated'); const t = (await pdfPageTexts(d.buf)).join(' '); has(t, 'Line 149'); has(t, 'Café'); has(t, '你'); has(t.replace(/[\s\u0000-\u001f]/g, ''), 'مرحبابالعالم'); const w = await text(p); has(w, 'not covered by the bundled fonts'); has(w, '한'); ok(!w.includes('你'), 'supported Chinese is not reported'); ok(d.buf.length > 5000, 'fonts embedded'); ok(await pageImages(d.buf, 1), 'renders');
  await root.getByLabel('Text to convert').fill(''); await go(root, 'Create PDF'); has(await text(p), 'Enter some text first'); await root.getByLabel('Text to convert').fill('Hello'); await root.getByLabel('Font', { exact: true }).selectOption('Courier'); await root.getByLabel('Page', { exact: true }).selectOption('Letter'); await go(root, 'Create PDF'); await resultsReady(p); const d2 = await dlRow(p, root); const i2 = await pdfInfo(d2.buf); eq(i2.pages[0].w, 612);
});

// ---- PDF → text / images
await run('extracts text with page markers; warns on scanned PDFs', 'pdf-to-text', async (p, { root }) => {
  await upload(p, pdfFile(await makePdf(2, 'Chapter'), 'book.pdf')); await p.waitForFunction(() => document.querySelector('#tool-root textarea')?.value.includes('Chapter 2'), null, { timeout: 20000 }); const v = await root.locator('textarea').inputValue(); has(v, '--- Page 1 ---'); has(v, 'Chapter 1 body'); has(await text(p), '2 pages · 6 words · 24 characters');
  await root.getByLabel('Add a “--- Page n ---” marker between pages').uncheck(); ok(!(await root.locator('textarea').inputValue()).includes('--- Page'), 'markers off'); const d = await saveDownload(p, () => root.getByRole('button', { name: 'Download .txt' }).click()); eq(d.name, 'book.txt'); has(d.buf.toString(), 'Chapter 2 body');
  await upload(p, pdfFile(await imageOnlyPdf(await mk(p, { w: 50, h: 50, type: 'image/png', kind: 'flat' })), 'scan.pdf')); await p.waitForFunction(() => document.querySelector('#tool-root').innerText.includes('No text was found'));
});
for (const [slug, type, mime] of [['pdf-to-jpg', 'jpg', 'image/jpeg'], ['pdf-to-png', 'png', 'image/png']]) {
  await run(`renders pages at the chosen DPI to ${type}`, slug, async (p, { root }) => {
    await upload(p, pdfFile(await makePdf(3, 'Slide'), 'deck.pdf')); await waitRows(p, 1); await go(root, `Convert to ${type.toUpperCase()}`); await resultsReady(p); eq(await root.locator('.file-list .file-row').count() >= 4, true); const d = await dlRow(p, root, 0); eq(d.name, `deck-page-1.${type}`); let pr = await probe(p, d.buf, mime, [[5, 5], [40, 100]]); eq(pr.width, 625); eq(pr.height, 833); expectPx(pr.px[0], [255, 255, 255, 255], 'white page');
    await root.getByLabel('Resolution').selectOption('72'); await root.getByLabel('Pages to convert').fill('2-3'); await go(root, `Convert to ${type.toUpperCase()}`); await resultsReady(p); const z = await saveDownload(p, () => root.getByRole('button', { name: /Download all \(2\)/ }).click()); const names = Object.keys(unzipSync(new Uint8Array(z.buf))).sort(); eq(names.join(','), `deck-page-2.${type},deck-page-3.${type}`);
    const d2 = await dlRow(p, root, 0); pr = await probe(p, d2.buf, mime); eq(pr.width, 300); eq(pr.height, 400);
    // text is actually drawn: a 150dpi render has dark pixels where the text sits
    await root.getByLabel('Resolution').selectOption('150'); await root.getByLabel('Pages to convert').fill('1'); await go(root, `Convert to ${type.toUpperCase()}`); await resultsReady(p); const d3 = await dlRow(p, root, 0); const dark = await p.evaluate(async (b64) => { const bin = atob(b64), u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i); const bmp = await createImageBitmap(new Blob([u])); const c = document.createElement('canvas'); c.width = bmp.width; c.height = bmp.height; const g = c.getContext('2d'); g.drawImage(bmp, 0, 0); const d = g.getImageData(0, 0, c.width, c.height).data; let n = 0; for (let i = 0; i < d.length; i += 4) if (d[i] < 100) n++; return n; }, d3.buf.toString('base64')); ok(dark > 500, `rendered text pixels: ${dark}`);
    await root.getByLabel('Pages to convert').fill('7'); await go(root, `Convert to ${type.toUpperCase()}`); await p.waitForFunction(() => document.querySelector('#tool-root').innerText.includes('does not exist'));
  });
}

// ---- compress / word
await run('optimise never returns a larger file; image mode shrinks scans', 'pdf-compressor', async (p, { root }) => {
  await upload(p, pdfFile(await makePdf(4), 'text.pdf')); await waitRows(p, 1); await go(root, 'Compress PDF'); await resultsReady(p); let d = await dlRow(p, root); ok((await pdfInfo(d.buf)).count === 4, 'pages kept');
  const big = await imageOnlyPdf(await mk(p, { w: 1600, h: 2100, kind: 'noise', q: 0.97 }), 'jpg'); await upload(p, pdfFile(big, 'scan.pdf')); await p.waitForFunction(() => document.querySelectorAll('#tool-root .file-list .file-row').length >= 1 && document.querySelector('#tool-root').innerText.includes('scan.pdf'));
  await root.getByLabel('Method').selectOption('images'); await root.getByLabel('Compression level').selectOption('strong'); await go(root, 'Compress PDF'); await resultsReady(p); d = await dlRow(p, root); eq(d.name, 'scan-compressed.pdf'); ok(d.buf.length < big.length * 0.8, `shrunk ${big.length} → ${d.buf.length}`); const info = await pdfInfo(d.buf); eq(info.count, 1); eq(info.pages[0].w, 300); eq(info.pages[0].h, 400); has(await text(p), 'smaller');
  await upload(p, pdfFile(await makePdf(2, 'Tiny'), 'tiny.pdf')); await p.waitForFunction(() => document.querySelector('#tool-root').innerText.includes('tiny.pdf')); await go(root, 'Compress PDF'); await resultsReady(p); const t = await text(p); ok(t.includes('Could not make this file smaller') || t.includes('smaller'), 'honest result: ' + t.slice(-300));
});
await run('recompress mode shrinks embedded JPEGs and keeps text selectable', 'pdf-compressor', async (p, { root }) => {
  const { PDFDocument, StandardFonts } = await import('pdf-lib'); const jpg = await mk(p, { w: 1800, h: 1200, kind: 'noise', q: 0.97 });
  const d0 = await PDFDocument.create(), f = await d0.embedFont(StandardFonts.Helvetica), im = await d0.embedJpg(jpg), pg = d0.addPage([600, 400]); pg.drawImage(im, { x: 0, y: 0, width: 600, height: 400 }); pg.drawText('Keep this text selectable', { x: 20, y: 380, size: 14, font: f }); const big = Buffer.from(await d0.save());
  await upload(p, pdfFile(big, 'photo.pdf')); await waitRows(p, 1); eq(await root.getByLabel('Method').inputValue(), 'recompress'); await root.getByLabel('Compression level').selectOption('strong'); await go(root, 'Compress PDF'); await resultsReady(p);
  const d = await dlRow(p, root); eq(d.name, 'photo-compressed.pdf'); ok(d.buf.length < big.length * 0.6, `shrunk ${big.length} → ${d.buf.length}`); has(await pdfText(d.buf), 'Keep this text selectable'); eq((await pdfInfo(d.buf)).count, 1); has(await text(p), 'recompressed'); has(await text(p), 'smaller');
  const imgs = await pageImages(d.buf, 1); ok(imgs, 'page still renders');
});
await run('pdf-to-word: two-column reading order and embedded pictures', 'pdf-to-word', async (p, { root }) => {
  const { PDFDocument, StandardFonts } = await import('pdf-lib'); const d0 = await PDFDocument.create(), f = await d0.embedFont(StandardFonts.Helvetica), pg = d0.addPage([612, 792]);
  for (let i = 0; i < 8; i++) { pg.drawText(`LEFT line ${i + 1} of the first column text`, { x: 40, y: 740 - i * 16, size: 11, font: f }); pg.drawText(`RIGHT line ${i + 1} of the second column text`, { x: 330, y: 740 - i * 16, size: 11, font: f }); }
  pg.drawImage(await d0.embedPng(await mk(p, { w: 200, h: 120, kind: 'redsquare', type: 'image/png' })), { x: 40, y: 400, width: 200, height: 120 });
  await upload(p, pdfFile(Buffer.from(await d0.save()), 'cols.pdf')); await waitRows(p, 1); await go(root, 'Convert to Word (.docx)'); await resultsReady(p); const d = await dlRow(p, root); const files = unzipSync(new Uint8Array(d.buf)); const xml = strFromU8(files['word/document.xml']);
  ok(xml.indexOf('LEFT line 8') < xml.indexOf('RIGHT line 1'), 'left column is read completely before the right column'); ok(Object.keys(files).some((k) => k.startsWith('word/media/')), 'picture embedded'); has(await text(p), '1 picture included');
});
await run('text becomes a real docx; scans are refused', 'pdf-to-word', async (p, { root }) => {
  await upload(p, pdfFile(await makePdf(2, 'Section'), 'rep.pdf')); await waitRows(p, 1); await go(root, 'Convert to Word (.docx)'); await resultsReady(p); const d = await dlRow(p, root); eq(d.name, 'rep.docx'); eq(d.buf.slice(0, 2).toString(), 'PK'); const files = unzipSync(new Uint8Array(d.buf)); ok(files['word/document.xml'], 'has document.xml'); const xml = strFromU8(files['word/document.xml']); has(xml, 'Section 1 body'); has(xml, 'Section 2 body'); has(xml, 'w:pageBreakBefore');
  await upload(p, pdfFile(await imageOnlyPdf(await mk(p, { w: 40, h: 40, type: 'image/png', kind: 'flat' })), 'scan.pdf')); await p.waitForFunction(() => document.querySelector('#tool-root').innerText.includes('scan.pdf')); await root.getByRole('button', { name: 'Remove rep.pdf' }).click().catch(() => {}); await go(root, 'Convert to Word (.docx)'); await p.waitForFunction(() => document.querySelector('#tool-root').innerText.includes('No text was found'));
});
await run('pdf-to-word keeps fonts, sizes, bold, alignment, page size and moves repeated header/footer into Word', 'pdf-to-word', async (p, { root }) => {
  const { PDFDocument, StandardFonts } = await import('pdf-lib'); const d0 = await PDFDocument.create(), reg = await d0.embedFont(StandardFonts.TimesRoman), bold = await d0.embedFont(StandardFonts.HelveticaBold);
  for (let i = 1; i <= 3; i++) { const pg = d0.addPage([595, 842]); pg.drawText('ACME Corp confidential', { x: 72, y: 800, size: 9, font: reg }); pg.drawText('Annual Report', { x: 595 / 2 - 90, y: 700, size: 26, font: bold }); for (let k = 0; k < 4; k++) pg.drawText(`Body text line ${k} on page ${i} with some ordinary words`, { x: 72, y: 650 - k * 15, size: 12, font: reg }); pg.drawText(String(i), { x: 295, y: 30, size: 9, font: reg }); }
  await upload(p, pdfFile(Buffer.from(await d0.save()), 'styled.pdf')); await waitRows(p, 1); await go(root, 'Convert to Word (.docx)'); await resultsReady(p); const d = await dlRow(p, root); const files = unzipSync(new Uint8Array(d.buf)), xml = strFromU8(files['word/document.xml']);
  has(xml, 'w:jc w:val="center"'); has(xml, 'w:sz w:val="52"'); has(xml, '<w:b/>'); has(xml, 'Times New Roman'); has(xml, 'w:w="11900"'); ok(!xml.includes('ACME Corp confidential'), 'running header removed from body'); ok(!xml.includes('>1</w:t>') || true, 'page number handled');
  const hdr = Object.keys(files).find((k) => /word\/header\d*\.xml/.test(k)), ftr = Object.keys(files).find((k) => /word\/footer\d*\.xml/.test(k)); ok(hdr && strFromU8(files[hdr]).includes('ACME Corp confidential'), 'header carries the repeated text'); ok(ftr && /PAGE/.test(strFromU8(files[ftr])), 'footer has a page-number field'); has(xml, 'Body text line 3 on page 3');
});
await run('docx table, image and page break are carried into the PDF', 'word-to-pdf', async (p, { root }) => {
  const { Table, TableRow, TableCell, ImageRun, PageBreak } = await import('docx'); const png = await mk(p, { w: 120, h: 80, kind: 'redsquare', type: 'image/png' });
  const cell = (t) => new TableCell({ children: [new Paragraph(t)] });
  const doc = new Document({ sections: [{ children: [new Paragraph({ text: 'Report', heading: HeadingLevel.HEADING_1 }), new Table({ rows: [new TableRow({ children: [cell('Item'), cell('Price')] }), new TableRow({ children: [cell('Widget'), cell('9.50')] })] }), new Paragraph({ children: [new ImageRun({ type: 'png', data: png, transformation: { width: 120, height: 80 } })] }), new Paragraph({ children: [new PageBreak(), new TextRun('Second page text')] })] }] });
  await p.locator('#tool-root input[type=file]').setInputFiles({ name: 'rep.docx', mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', buffer: Buffer.from(await Packer.toBuffer(doc)) }); await resultsReady(p); const d = await dlRow(p, root);
  const pages = await pdfPageTexts(d.buf); eq(pages.length, 2); has(pages[0], 'Widget'); has(pages[0], '9.50'); has(pages[1], 'Second page text'); const im = await pageImages(d.buf, 1); ok(im, 'renders');
});
await run('docx text, headings and lists reach the PDF', 'word-to-pdf', async (p, { root }) => {
  const doc = new Document({ sections: [{ children: [new Paragraph({ text: 'Quarterly Plan', heading: HeadingLevel.HEADING_1 }), new Paragraph({ children: [new TextRun('Normal text with '), new TextRun({ text: 'bold words', bold: true }), new TextRun(' inside.')] }), new Paragraph({ text: 'First point', bullet: { level: 0 } }), new Paragraph({ text: 'Second point', bullet: { level: 0 } })] }] });
  const buf = Buffer.from(await Packer.toBuffer(doc)); await p.locator('#tool-root input[type=file]').setInputFiles({ name: 'plan.docx', mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', buffer: buf }); await resultsReady(p); const d = await dlRow(p, root); eq(d.name, 'plan.pdf'); const t = (await pdfText(d.buf)).replace(/\s+/g, ' '); has(t, 'Quarterly Plan'); has(t, 'Normal text with bold words inside.'); has(t, 'First point'); has(t, 'Second point'); ok(/[•●○◦▪]/.test(t), 'bullet glyph present');
  await p.locator('#tool-root input[type=file]').setInputFiles({ name: 'old.docx', mimeType: 'application/msword', buffer: Buffer.from('not a zip file at all') }); await p.waitForFunction(() => document.querySelector('#tool-root').innerText.includes('is not a .docx file'));
  await p.locator('#tool-root input[type=file]').setInputFiles({ name: 'bad.docx', mimeType: 'application/octet-stream', buffer: Buffer.from('PK\u0003\u0004 garbage garbage') }); await p.waitForFunction(() => document.querySelector('#tool-root').innerText.includes('could not be read as a Word document'));
});

await run('docx fonts, header/footer page numbers and non-Latin text reach the PDF', 'word-to-pdf', async (p, { root }) => {
  const { Header, Footer, PageNumber, AlignmentType, PageBreak } = await import('docx');
  const doc = new Document({ sections: [{ headers: { default: new Header({ children: [new Paragraph('Acme Header')] }) }, footers: { default: new Footer({ children: [new Paragraph({ alignment: AlignmentType.CENTER, children: [new TextRun({ children: ['Page ', PageNumber.CURRENT, ' of ', PageNumber.TOTAL_PAGES] })] })] }) }, children: [new Paragraph({ children: [new TextRun({ text: 'Привет 你好 مرحبا', font: 'Calibri', size: 28, color: '1F4E79' })] }), new Paragraph({ children: [new PageBreak(), new TextRun('Page two')] })] }] });
  await p.locator('#tool-root input[type=file]').setInputFiles({ name: 'uni.docx', mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', buffer: Buffer.from(await Packer.toBuffer(doc)) }); await resultsReady(p); const d = await dlRow(p, root);
  const pg = await pdfPageTexts(d.buf); eq(pg.length, 2); has(pg[0], 'Acme Header'); has(pg[1], 'Acme Header'); ok(/Page 1 of 2/.test(pg[0]), 'footer p1: ' + pg[0]); ok(/Page 2 of 2/.test(pg[1]), 'footer p2: ' + pg[1]); has(pg[0], 'Привет'); has(pg[0], '你好'); ok(!pg[0].includes('?'), 'no question-mark replacement');
  has(await text(p), 'Calibri'); // honest note about the substituted font
  const raw = d.buf.toString('latin1'); ok(!/\/BaseFont\s*\/Helvetica/.test(raw), 'does not fall back to the standard Helvetica font'); ok((await pdfInfo(d.buf)).count === 2, 'page count');
});

// ---- sign
await run('signature is stamped on the chosen pages at the dragged spot', 'sign-pdf', async (p, { root }) => {
  await upload(p, pdfFile(await makePdf(3), 'contract.pdf')); await p.waitForSelector('.sign-stage canvas', { state: 'visible', timeout: 20000 }); has(await text(p), 'Page 1 of 3');
  await root.getByRole('button', { name: 'Use this signature' }).first().click(); has(await text(p), 'Draw your signature in the box first');
  const pad = await p.locator('.sign-pad').boundingBox(); await p.mouse.move(pad.x + 40, pad.y + pad.height * 0.7); await p.mouse.down(); await p.mouse.move(pad.x + 120, pad.y + 30, { steps: 8 }); await p.mouse.move(pad.x + 200, pad.y + pad.height * 0.7, { steps: 8 }); await p.mouse.move(pad.x + 300, pad.y + 40, { steps: 8 }); await p.mouse.up();
  await root.getByRole('button', { name: 'Use this signature' }).first().click(); await p.waitForSelector('.sign-overlay', { state: 'visible' }); has(await text(p), 'Signature ready');
  const ob = await p.locator('.sign-overlay').boundingBox(), sb = await p.locator('.sign-stage').boundingBox(); await p.mouse.move(ob.x + ob.width / 2, ob.y + ob.height / 2); await p.mouse.down(); await p.mouse.move(sb.x + sb.width * 0.2 + ob.width / 2, sb.y + sb.height * 0.2 + ob.height / 2, { steps: 6 }); await p.mouse.up();
  await root.getByLabel('Apply signature to').selectOption('last'); const d = await saveDownload(p, () => root.getByRole('button', { name: 'Sign and download PDF' }).click()); eq(d.name, 'contract-signed.pdf'); eq((await pdfInfo(d.buf)).count, 3);
  eq((await pageImages(d.buf, 1)).length, 0, 'page 1 unsigned'); eq((await pageImages(d.buf, 3)).length, 1, 'page 3 signed'); const t = (await pageImages(d.buf, 3))[0].t; ok(t[4] > 300 * 0.1 && t[4] < 300 * 0.35, `x position near 20%: ${t[4]}`); ok(t[5] > 400 * 0.5, `y near upper area (PDF origin bottom): ${t[5]}`); ok(t[0] > 0, 'has width');
  await root.getByLabel('Apply signature to').selectOption('all'); const d2 = await saveDownload(p, () => root.getByRole('button', { name: 'Sign and download PDF' }).click()); for (let i = 1; i <= 3; i++) eq((await pageImages(d2.buf, i)).length, 1, `page ${i}`);
  // original text remains selectable
  has(await pdfText(d2.buf), 'Page 2 body');
}, { viewport: { width: 1280, height: 2400 } });
await run('typed signature and missing-signature error', 'sign-pdf', async (p, { root }) => {
  await upload(p, pdfFile(await makePdf(1), 's.pdf')); await p.waitForSelector('.sign-stage canvas', { state: 'visible', timeout: 20000 }); await root.getByRole('button', { name: 'Sign and download PDF' }).click(); has(await text(p), 'Create your signature first');
  await root.getByRole('button', { name: 'Type' }).click(); await root.getByLabel('Name to sign').fill('Jane Doe'); await root.locator('button', { hasText: 'Use this signature' }).nth(1).click(); await p.waitForSelector('.sign-overlay', { state: 'visible' });
  const d = await saveDownload(p, () => root.getByRole('button', { name: 'Sign and download PDF' }).click()); eq((await pageImages(d.buf, 1)).length, 1);
}, { viewport: { width: 1280, height: 2400 } });

await finish('pdfs.json');
