// QA regression tests added during the bug-fix / UX pass.
import { init, run, finish, eq, has, ok } from './harness.js';
import { mk, put, settle, probe, expectPx } from './imgutil.js';
await init();
const text = (p) => p.locator('#tool-root').innerText();

await run('crop: file info, centred stage without scroll, live output preview, reset', 'image-cropper', async (p, { root }) => {
  await put(p, await mk(p, { w: 800, h: 600, kind: 'halves', type: 'image/png' }), 'holiday-photo-with-a-very-long-file-name-for-testing.png', 'image/png'); await p.waitForSelector('.crop-box');
  has(await text(p), '800 × 600 px'); has(await text(p), 'PNG');
  const wrap = await p.locator('.crop-wrap').evaluate((e) => ({ sw: e.scrollWidth, cw: e.clientWidth, oy: getComputedStyle(e).overflow })); ok(wrap.sw <= wrap.cw + 1, 'no internal horizontal scroll');
  await p.waitForFunction(() => document.querySelector('.crop-pv')?.width > 10);
  const before = await p.locator('.crop-pv').evaluate((c) => c.width + 'x' + c.height); await root.getByLabel('Crop width in pixels').fill('200'); await p.waitForTimeout(200);
  const after = await p.locator('.crop-pv').evaluate((c) => c.width + 'x' + c.height); ok(before !== after, 'preview follows crop');
  await root.getByRole('button', { name: 'Reset crop' }).click(); eq(await root.getByLabel('Crop width in pixels').inputValue(), '640');
  await p.locator('.crop-handle.e').waitFor();
});

await run('blur: visual region picker is hidden for whole image and drives the numbers', 'image-blur-tool', async (p, { root }) => {
  await put(p, await mk(p, { w: 400, h: 300, kind: 'halves', type: 'image/png' }), 'b.png', 'image/png'); await settle(p);
  ok(!(await p.locator('.crop-box').isVisible()), 'no region box in whole-image mode'); ok(!(await root.getByLabel('Region left in percent').isVisible()), 'no coordinates in whole-image mode');
  await root.getByLabel('Area', { exact: true }).selectOption('region'); await p.waitForSelector('.crop-box', { state: 'visible' });
  const l0 = Number(await root.getByLabel('Region left in percent').inputValue()), b = await p.locator('.crop-box').boundingBox();
  await p.mouse.move(b.x + b.width / 2, b.y + b.height / 2); await p.mouse.down(); await p.mouse.move(b.x + b.width / 2 + 60, b.y + b.height / 2, { steps: 5 }); await p.mouse.up(); await settle(p);
  ok(Number(await root.getByLabel('Region left in percent').inputValue()) > l0, 'dragging moved the region');
  has(await text(p), 'does not securely hide');
});

import { pdfText, pageImages } from './pdfutil.js';
import { saveDownload } from './harness.js';
await run('invoice with Arabic, Urdu, Hindi and Chinese text', 'invoice-generator', async (p, { root }) => {
  await root.getByLabel('Business name').fill('شركة النور'); await root.getByLabel('Name', { exact: true }).fill('Zoë 北京公司'); await root.getByPlaceholder('Description').first().fill('हिंदी सेवा — خدمات'); await root.getByLabel('Quantity').first().fill('2'); await root.getByLabel('Unit price').first().fill('25');
  ok((await root.getByLabel('Business name').getAttribute('dir')) === 'auto', 'inputs use dir=auto');
  const d = await saveDownload(p, () => root.getByRole('button', { name: 'Download PDF' }).click()); ok(d.buf.slice(0, 5).toString() === '%PDF-', 'pdf header'); const t = (await pdfText(d.buf)).replace(/[\s\u0000-\u001f]/g, '');
  has(t, 'شركةالنور'); has(t, '北京公司'); has(t, 'Zoë'); has(t, '$50.00'); ok(!t.includes('?'), 'no question marks'); ok(!(await text(p)).includes('not covered'), 'no warning for supported scripts'); ok(d.buf.length > 5000, 'fonts embedded'); ok(await pageImages(d.buf, 1), 'renders');
  await root.getByPlaceholder('Description').first().fill('한국어 item'); const d2 = await saveDownload(p, () => root.getByRole('button', { name: 'Download PDF' }).click()); ok(d2.buf.length > 1000, 'still produced'); has(await text(p), 'not covered by the bundled fonts'); has(await text(p), '한');
});
await run('invoice: live preview, fixed + percent discount, tax, shipping, logo and PDF agree', 'invoice-generator', async (p, { root }) => {
  await root.getByLabel('Business name').fill('Acme Ltd'); await root.getByPlaceholder('Description').first().fill('Widgets'); await root.getByLabel('Quantity').first().fill('3'); await root.getByLabel('Unit price').first().fill('19.99');
  await root.getByLabel('Discount (%)').fill('10'); await root.getByLabel('Discount (fixed amount)').fill('5'); await root.getByLabel('Tax rate (%)').fill('8'); await root.getByLabel('Shipping / fees').fill('4.5');
  await root.getByLabel('Logo image (PNG or JPG, optional)').setInputFiles({ name: 'logo.png', mimeType: 'image/png', buffer: await mk(p, { w: 200, h: 80, kind: 'redsquare', type: 'image/png' }) });
  await p.waitForSelector('.doc-preview img.pv-logo'); const pv = await p.locator('.doc-preview').innerText(); has(pv, '$57.39'); has(pv, 'Widgets'); has(pv, 'Acme Ltd'); has(pv, '−$11.00');
  const d = await saveDownload(p, () => root.getByRole('button', { name: 'Download PDF' }).click()); const t = await pdfText(d.buf); has(t, '$57.39'); has(t, '$59.97'); has(t, 'Widgets'); ok(await pageImages(d.buf, 1), 'renders with logo');
  await root.getByLabel('Quantity').first().fill('-1'); has(await text(p), 'must be 0 or more');
});
await run('ad revenue: visitors → sessions → page views, period and currency', 'ad-revenue-calculator', async (p, { root }) => {
  await root.getByLabel('What traffic number do you have?').selectOption('vis'); await root.getByLabel('Traffic amount').fill('1000'); await root.getByLabel('Sessions per visitor').fill('1.5'); await root.getByLabel('Page views per session').fill('2'); await root.getByLabel('Currency').selectOption('EUR');
  let t = await text(p); has(t, '3,000'); has(t, '€270.00'); has(t, '€9.00');
  await root.getByLabel('That number is per').selectOption('month'); t = await text(p); has(t, '100'); has(t, '€9.00');
});
import { modulesFromRow, decodeEan } from './barcodeDecode.js';
const scanBarcode = (p) => p.evaluate(async () => {
  const svg = document.querySelector('#tool-root svg'), s = new XMLSerializer().serializeToString(svg), img = new Image(); img.src = URL.createObjectURL(new Blob([s], { type: 'image/svg+xml' })); await img.decode();
  const c = document.createElement('canvas'); c.width = img.width * 3; c.height = img.height * 3; const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(img, 0, 0, c.width, c.height);
  const row = g.getImageData(0, Math.floor(c.height * 0.3), c.width, 1).data, dark = []; for (let x = 0; x < c.width; x++) dark.push(row[x * 4] < 128); return dark;
});
await run('barcode: EAN-13, EAN-8 and UPC-A are decodable and carry correct check digits', 'barcode-generator', async (p, { root }) => {
  const sel = root.locator('select').first(), inp = root.locator('input[type=text]').first();
  await sel.selectOption('EAN13'); await inp.fill('590123412345'); has(await text(p), 'Check digit 7 added'); eq(decodeEan(modulesFromRow(await scanBarcode(p))), '5901234123457');
  await inp.fill('5901234123450'); has(await text(p), 'should be 7'); 
  await sel.selectOption('EAN8'); await inp.fill('9638507'); eq(decodeEan(modulesFromRow(await scanBarcode(p))), '96385074');
  await sel.selectOption('UPC'); await inp.fill('01234567890'); eq(decodeEan(modulesFromRow(await scanBarcode(p))), '0012345678905'); // UPC-A is EAN-13 with a leading 0
  await sel.selectOption('CODE39'); await inp.fill('abc'); has(await text(p), 'capital letters');
});
await run('typing test: custom text is used, typed back and scored; bad text is explained', 'typing-speed-test', async (p, { root }) => {
  await root.getByLabel('Text', { exact: true }).selectOption('custom'); await root.getByLabel('Your own text to type').fill('too short'); await root.getByRole('button', { name: 'Use this text' }).click(); has(await text(p), 'at least 10 characters');
  await root.getByLabel('Your own text to type').fill('Practice makes progress, “always”.\nKeep going.'); await root.getByRole('button', { name: 'Use this text' }).click(); has(await root.locator('.result-box').first().innerText(), 'Practice makes progress, "always". Keep going.');
  await root.getByLabel('Type the text above here').click(); await root.getByLabel('Type the text above here').pressSequentially('Practice makes progress, "always". Keep going.'); await p.waitForFunction(() => document.querySelector('#tool-root').innerText.includes('Result:')); has(await text(p), '100.0% accuracy');
  await root.getByRole('button', { name: 'Restart' }).click(); await root.getByLabel('Type the text above here').pressSequentially('Prxctice'); has(await text(p), 'Accuracy');
});
await finish("qa.json");
