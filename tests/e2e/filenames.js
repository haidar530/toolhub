// End-to-end checks for the "Output file name" field: the downloaded file really carries the typed name, extensions are kept
// correct, Unicode names work and multi-file downloads are numbered (and still ZIP).
import fs from 'node:fs';
import { unzipSync } from 'fflate';
import { init, run, finish, eq, has, ok, saveDownload, out } from './harness.js';
import { mk, put, settle } from './imgutil.js';
import { makePdf } from './pdfutil.js';
import { OUTPUT_NAME_TOOLS } from '../../src/config/output-names.js';
import { tools, isPublished } from '../../src/config/tools.registry.js';
await init(); fs.mkdirSync(out, { recursive: true });
const name = (p, v) => p.locator('#output-name').fill(v);
const dlBtn = (p, label, i = 0) => saveDownload(p, () => p.locator('#tool-root').getByRole('button', { name: label }).nth(i).click());
const pdfFile = (buf, n) => ({ name: n, mimeType: 'application/pdf', buffer: buf });

await run('plain-text download uses the typed name, keeps .txt, falls back to the default, sanitises and supports Urdu/Arabic', 'word-counter', async (p) => {
  await p.locator('#tool-root textarea').first().fill('hello world');
  const cases = [['', 'text.txt'], ['My Notes', 'My Notes.txt'], ['notes.txt', 'notes.txt'], ['Data Report.TXT', 'Data Report.txt'], ['a/b:c*d?', 'a b c d.txt'], ['میری دستاویز', 'میری دستاویز.txt'], ['تقرير البيانات', 'تقرير البيانات.txt'], ['   ', 'text.txt']];
  for (const [typed, expected] of cases) { await name(p, typed); const d = await dlBtn(p, 'Download .txt'); eq(d.name, expected, `typed ${JSON.stringify(typed)}:`); eq(d.buf.toString(), 'hello world'); }
  await p.locator('.output-name-saved').waitFor(); has(await p.locator('.output-name-saved').innerText(), 'Saved as:');
});
await run('PDF output: name + .pdf, real PDF bytes', 'text-to-pdf', async (p, { root }) => {
  await root.locator('textarea').first().fill('Hello PDF'); await root.getByRole('button', { name: 'Create PDF' }).click();
  await name(p, 'Data Report'); let d = await dlBtn(p, 'Download PDF'); eq(d.name, 'Data Report.pdf'); eq(d.buf.slice(0, 5).toString(), '%PDF-');
  await name(p, 'تقرير.pdf'); d = await dlBtn(p, 'Download PDF'); eq(d.name, 'تقرير.pdf');
  await name(p, ''); d = await dlBtn(p, 'Download PDF'); eq(d.name, 'document.pdf');
});
await run('merged PDF takes the typed name', 'merge-pdf', async (p, { root }) => {
  await p.locator('#tool-root input[type=file]').first().setInputFiles([pdfFile(await makePdf(1, 'A'), 'a.pdf'), pdfFile(await makePdf(1, 'B'), 'b.pdf')]);
  await p.waitForFunction(() => document.querySelectorAll('#tool-root .file-list .file-row').length >= 2); await root.getByRole('button', { name: 'Merge PDFs' }).click();
  await p.waitForFunction(() => /Download/.test(document.querySelector('#tool-root').innerText) && document.querySelectorAll('#tool-root .file-list .file-row').length >= 3, null, { timeout: 20000 });
  await name(p, 'My Document'); const d = await saveDownload(p, () => root.locator('.file-row button', { hasText: 'Download' }).last().click()); eq(d.name, 'My Document.pdf');
});
await run('PDF split: several files are numbered and the ZIP keeps working with numbered entries', 'split-pdf', async (p, { root }) => {
  await p.locator('#tool-root input[type=file]').first().setInputFiles([pdfFile(await makePdf(6, 'P'), 'doc.pdf')]);
  await p.waitForFunction(() => document.querySelectorAll('#tool-root .file-list .file-row').length >= 1);
  const btn = root.getByRole('button', { name: 'Split PDF' }); await btn.click();
  await p.waitForFunction(() => /Download all \(\d+\) as ZIP/.test(document.querySelector('#tool-root').innerText), null, { timeout: 20000 });
  const plain = await dlBtn(p, /Download all/); const plainNames = Object.keys(unzipSync(plain.buf)); ok(plainNames.length >= 2, 'zip has several files'); ok(plainNames.every((n) => n.endsWith('.pdf')), 'pdf entries');
  await name(p, 'Chapters'); const z = await dlBtn(p, /Download all/); eq(z.name, 'Chapters.zip'); const entries = Object.keys(unzipSync(z.buf)); eq(entries.join(','), entries.map((_, i) => `Chapters-${i + 1}.pdf`).join(','));
  const one = await saveDownload(p, () => root.locator('.file-row button', { hasText: 'Download' }).nth(1).click()); eq(one.name, 'Chapters-2.pdf');
});
await run('images: typed name + correct extension, numbering for several images, ZIP name and entries, Unicode', 'image-compressor', async (p, { root }) => {
  const a = await mk(p, { w: 300, h: 200, kind: 'noise', q: 0.9 }), b = await mk(p, { w: 320, h: 220, kind: 'noise', q: 0.9 });
  await put(p, a, 'one.jpg', 'image/jpeg'); await settle(p);
  await name(p, 'Holiday Photo'); let d = await saveDownload(p, () => root.locator('.file-row button', { hasText: 'Download' }).first().click()); eq(d.name, 'Holiday Photo.jpg'); eq(d.buf[0], 0xff);
  await name(p, 'holiday.jpeg'); d = await saveDownload(p, () => root.locator('.file-row button', { hasText: 'Download' }).first().click()); eq(d.name, 'holiday.jpg', 'jpeg typed on a jpg output');
  await name(p, 'صورة العطلة'); d = await saveDownload(p, () => root.locator('.file-row button', { hasText: 'Download' }).first().click()); eq(d.name, 'صورة العطلة.jpg');
  await name(p, ''); d = await saveDownload(p, () => root.locator('.file-row button', { hasText: 'Download' }).first().click()); eq(d.name, 'one-compressed.jpg');
  await p.locator('#tool-root input[type=file]').first().setInputFiles([{ name: 'a.jpg', mimeType: 'image/jpeg', buffer: Buffer.from(a) }, { name: 'b.jpg', mimeType: 'image/jpeg', buffer: Buffer.from(b) }]); await settle(p); await p.waitForTimeout(500);
  const rows = await root.locator('.img-card').count(); ok(rows >= 2, 'two image rows: ' + rows);
  await name(p, 'Trip'); const z = await dlBtn(p, /Download all/); eq(z.name, 'Trip.zip'); eq(Object.keys(unzipSync(z.buf)).sort().join(','), 'Trip-1.jpg,Trip-2.jpg,Trip-3.jpg');
  const second = await saveDownload(p, () => root.locator('.img-card').nth(1).getByRole('button', { name: /^Download/ }).click()); eq(second.name, 'Trip-2.jpg');
  await name(p, ''); const z2 = await dlBtn(p, /Download all/); eq(z2.name, 'compressed-images.zip'); ok(Object.keys(unzipSync(z2.buf)).every((n) => /-compressed\.jpg$/.test(n)), 'default entry names kept');
});
await run('format converters keep the converted extension', 'png-to-jpg', async (p, { root }) => {
  const a = await mk(p, { w: 120, h: 80, kind: 'noise', q: 0.9, type: 'image/png' }); await put(p, a, 'logo.png', 'image/png'); await settle(p);
  await name(p, 'Brand logo.png'); const d = await saveDownload(p, () => root.locator('.file-row button', { hasText: 'Download' }).first().click()); eq(d.name, 'Brand logo.png.jpg'); eq(d.buf[0], 0xff);
});
await run('favicon generator: individual files keep their exact names, the ZIP can be renamed', 'favicon-generator', async (p, { root }) => {
  await root.getByRole('button', { name: 'From letters' }).click();
  await p.waitForFunction(() => /favicon\.ico/.test(document.querySelector('#tool-root').innerText), null, { timeout: 20000 }); await name(p, 'My Icons');
  const ico = await saveDownload(p, () => root.locator('.file-row', { hasText: 'favicon.ico' }).getByRole('button', { name: /Download/ }).click()); eq(ico.name, 'favicon.ico');
  const z = await dlBtn(p, 'Download all as ZIP'); eq(z.name, 'My Icons.zip'); ok(Object.keys(unzipSync(z.buf)).includes('favicon.ico'), 'zip keeps favicon.ico');
});
await run('robots.txt generator has no name field (the file must be called robots.txt)', 'robots-txt-generator', async (p) => { eq(await p.locator('#output-name').count(), 0); });
await run('tools that download nothing have no field', 'percentage-calculator', async (p) => { eq(await p.locator('#output-name').count(), 0); });
await run('the field is responsive and labelled on a phone', 'word-counter', async (p) => {
  await p.setViewportSize({ width: 360, height: 800 }); await p.locator('#output-name').waitFor(); ok(!(await p.evaluate(() => document.documentElement.scrollWidth > innerWidth)), 'no horizontal overflow');
  const box = await p.locator('#output-name').boundingBox(); ok(box.width > 200 && box.height >= 40, 'usable size'); eq(await p.getByLabel('Output file name (optional)').count(), 1);
  const rtl = await p.locator('#output-name').getAttribute('dir'); eq(rtl, 'auto');
});
for (const slug of OUTPUT_NAME_TOOLS.filter((s) => isPublished(tools.find((t) => t.slug === s)))) await run('has the output file name field', slug, async (p) => { eq(await p.locator('#output-name').count(), 1); });
await finish('filenames.json');
