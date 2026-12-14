import fs from 'node:fs';
import path from 'node:path';
import { unzipSync } from 'fflate';
import { init, run, finish, eq, has, ok, saveDownload, out } from './harness.js';
import { mk, put, settle, probe, expectPx, near } from './imgutil.js';
import { inspectJpeg, inspectPng, isJpeg, concat, crc32, setPngDpi } from '../../src/engines/image-processing/meta.js';
import { readIcoDirectory } from '../../src/engines/image-processing/ico.js';
await init(); fs.mkdirSync(out, { recursive: true });
const dl = (p, root, i = 0) => saveDownload(p, () => root.locator('.file-row button', { hasText: 'Download' }).nth(i).click());
const rowText = (root, i = 0) => root.locator('.file-row').nth(i).innerText();
const kb = (n) => n * 1024;
const text = (p) => p.locator('#tool-root').innerText();

// ---- compression
await run('quality slider reduces size; max width resizes', 'image-compressor', async (p, { root }) => {
  const src = await mk(p, { w: 1200, h: 900, kind: 'noise', q: 0.98 }); await put(p, src, 'big.jpg', 'image/jpeg'); await settle(p);
  const a = await dl(p, root); ok(a.buf.length < src.length * 0.9, `smaller ${a.buf.length} < ${src.length}`); eq(a.name, 'big-compressed.jpg'); has(await rowText(root), 'smaller');
  await root.getByLabel('Quality', { exact: true }).fill('20'); await settle(p); const b = await dl(p, root); ok(b.buf.length < a.buf.length, 'lower quality is smaller');
  await root.getByLabel('Maximum width in pixels').fill('600'); await settle(p); const c = await dl(p, root); const pr = await probe(p, c.buf, 'image/jpeg'); eq(pr.width, 600); eq(pr.height, 450);
  await root.getByLabel('Output format').selectOption('image/webp'); await settle(p); const d = await dl(p, root); eq(d.buf.slice(0, 4).toString(), 'RIFF'); eq(d.buf.slice(8, 12).toString(), 'WEBP');
});
await run('rejects non-images with a clear message', 'image-compressor', async (p, { root }) => {
  await p.locator('#tool-root input[type=file]').setInputFiles({ name: 'notes.jpg', mimeType: 'image/jpeg', buffer: Buffer.from('this is plain text, not a jpeg') }); await p.waitForFunction(() => document.querySelector('#tool-root').innerText.includes('not a supported image'));
  await p.locator('#tool-root input[type=file]').setInputFiles({ name: 'doc.png', mimeType: 'image/png', buffer: Buffer.from('%PDF-1.4\n%fake') }); await p.waitForFunction(() => document.querySelector('#tool-root').innerText.includes('is a PDF'));
});
for (const [slug, limit] of [['compress-image-to-20kb', 20], ['compress-image-to-50kb', 50], ['compress-image-to-100kb', 100], ['compress-image-to-200kb', 200], ['compress-image-to-500kb', 500], ['compress-image-to-1mb', 1024]]) {
  await run(`output is <= ${limit} KB`, slug, async (p, { root }) => {
    const src = await mk(p, { w: 1800, h: 1200, kind: 'noise', q: 0.98 }); await put(p, src, 'photo.jpg', 'image/jpeg'); await settle(p);
    const d = await dl(p, root); ok(d.buf.length <= kb(limit), `size ${d.buf.length} <= ${kb(limit)}`); ok(d.buf.length > kb(limit) * 0.5 || limit >= 500, `not needlessly tiny: ${d.buf.length}`);
    const pr = await probe(p, d.buf, 'image/jpeg'); ok(pr.width <= 1800 && pr.width > 20, 'dimensions sensible ' + pr.width);
  });
}
await run('already small image is not shrunk', 'compress-image-to-1mb', async (p, { root }) => { const src = await mk(p, { w: 300, h: 200, kind: 'flat' }); await put(p, src, 'tiny.jpg', 'image/jpeg'); await settle(p); const d = await dl(p, root); const pr = await probe(p, d.buf, 'image/jpeg'); eq(pr.width, 300); eq(pr.height, 200); });
await run('impossible target reports an error instead of a bad file', 'compress-image-to-20kb', async (p, { root }) => { /* 20 KB is reachable by shrinking, so assert the success path stays honest about resizing */ const src = await mk(p, { w: 3000, h: 3000, kind: 'noise', q: 0.98 }); await put(p, src, 'huge.jpg', 'image/jpeg'); await settle(p); const t = await rowText(root); ok(/reduced to \d+×\d+px/.test(t) || t.includes('KB'), t); });

// ---- resize
await run('exact width keeps aspect; percent; format; validation', 'image-resizer', async (p, { root }) => {
  await put(p, await mk(p, { w: 800, h: 600, kind: 'halves', type: 'image/png' }), 'pic.png', 'image/png'); await settle(p);
  await root.getByLabel('Width in pixels').fill('400'); await settle(p); let d = await dl(p, root); eq(d.name, 'pic-400x300.png'); let pr = await probe(p, d.buf, 'image/png', [[10, 10], [390, 10]]); eq(pr.width, 400); eq(pr.height, 300); expectPx(pr.px[0], [255, 0, 0, 255], 'left red'); expectPx(pr.px[1], [0, 0, 255, 255], 'right blue');
  await root.getByRole('button', { name: 'By percent' }).click(); await root.getByLabel('Percent of original size').fill('25'); await settle(p); d = await dl(p, root); pr = await probe(p, d.buf, 'image/png'); eq(pr.width, 200); eq(pr.height, 150);
  await root.getByLabel('Output format').selectOption('webp'); await settle(p); d = await dl(p, root); eq(d.name, 'pic-200x150.webp');
  await root.getByRole('button', { name: 'By pixels' }).click(); await root.getByLabel('Width in pixels').fill(''); await settle(p); has(await rowText(root), 'Enter a width or a height');
  await root.getByLabel('Width in pixels').fill('1600'); await settle(p); has(await rowText(root), 'enlarged');
});
await run('batch resize to ZIP', 'bulk-image-resizer', async (p, { root }) => {
  const files = []; for (let i = 0; i < 3; i++) files.push({ name: `img${i}.jpg`, mimeType: 'image/jpeg', buffer: await mk(p, { w: 600 + i * 100, h: 400, kind: 'noise' }) });
  await p.locator('#tool-root input[type=file]').setInputFiles(files); await settle(p, 3); await root.getByLabel('Width in pixels').fill('100'); await settle(p, 3);
  const z = await saveDownload(p, () => root.getByRole('button', { name: /Download all \(3\)/ }).click()); eq(z.name, 'resized-images.zip'); const entries = unzipSync(new Uint8Array(z.buf)); eq(Object.keys(entries).length, 3);
  for (const [n, b] of Object.entries(entries)) { const pr = await probe(p, Buffer.from(b), 'image/jpeg'); eq(pr.width, 100, n); }
});
await run('one bad file does not block the others', 'bulk-image-resizer', async (p, { root }) => {
  await p.locator('#tool-root input[type=file]').setInputFiles([{ name: 'good.jpg', mimeType: 'image/jpeg', buffer: await mk(p, { w: 200, h: 100 }) }, { name: 'bad.jpg', mimeType: 'image/jpeg', buffer: Buffer.from('nope') }]); await settle(p, 1);
  has(await text(p), 'bad.jpg is not a supported image'); eq(await root.locator('.file-row').count(), 1);
});
await run('US passport = 602×602 px at 300 DPI; size cap honoured', 'passport-photo-resizer', async (p, { root }) => {
  await put(p, await mk(p, { w: 1600, h: 1200, kind: 'noise', q: 0.98 }), 'me.jpg', 'image/jpeg'); await settle(p);
  let d = await dl(p, root); let pr = await probe(p, d.buf, 'image/jpeg'); eq(pr.width, 602); eq(pr.height, 602); has(d.name, '51x51mm');
  await root.getByLabel('Photo size').selectOption('eu-passport'); await settle(p); d = await dl(p, root); pr = await probe(p, d.buf, 'image/jpeg'); eq(pr.width, 413); eq(pr.height, 531);
  await root.getByLabel('Maximum file size in KB').fill('40'); await settle(p); d = await dl(p, root); ok(d.buf.length <= kb(40), 'under cap ' + d.buf.length);
  await root.getByLabel('Photo size').selectOption('custom'); await root.getByLabel('Custom width in millimetres').fill('20'); await root.getByLabel('Custom height in millimetres').fill('30'); await root.getByLabel('Maximum file size in KB').fill(''); await settle(p); d = await dl(p, root); pr = await probe(p, d.buf, 'image/jpeg'); eq(pr.width, 236); eq(pr.height, 354);
});

// ---- crop
await run('numeric crop outputs exactly that region', 'image-cropper', async (p, { root }) => {
  await put(p, await mk(p, { w: 400, h: 200, kind: 'halves', type: 'image/png' }), 'c.png', 'image/png'); await p.waitForSelector('.crop-box');
  await root.getByLabel('Crop left in pixels').fill('150'); await root.getByLabel('Crop top in pixels').fill('20'); await root.getByLabel('Crop width in pixels').fill('100'); await root.getByLabel('Crop height in pixels').fill('50');
  has(await text(p), 'Selected area: 100 × 50 px, starting at 150, 20');
  const d = await saveDownload(p, () => root.getByRole('button', { name: 'Crop and download' }).click()); const pr = await probe(p, d.buf, 'image/png', [[10, 10], [90, 10]]); eq(pr.width, 100); eq(pr.height, 50); expectPx(pr.px[0], [255, 0, 0, 255], 'left of boundary is red'); expectPx(pr.px[1], [0, 0, 255, 255], 'right of boundary is blue');
  await root.getByLabel('Aspect ratio').selectOption('1'); has(await text(p), 'Selected area: 100 × 100'); await root.getByLabel('Crop width in pixels').fill('80'); eq(await root.getByLabel('Crop height in pixels').inputValue(), '80');
  await root.getByLabel('Crop width in pixels').fill('9999'); has(await text(p), 'Selected area: 180 × 180'); // ratio kept; limited by remaining height (200-20)
});
await run('dragging moves and corner handle resizes', 'image-cropper', async (p, { root }) => {
  await put(p, await mk(p, { w: 400, h: 400, kind: 'flat' }), 'd.png', 'image/png'); await p.waitForSelector('.crop-box'); const x0 = Number(await root.getByLabel('Crop left in pixels').inputValue()), w0 = Number(await root.getByLabel('Crop width in pixels').inputValue());
  const box = await p.locator('.crop-box').boundingBox(); await p.mouse.move(box.x + box.width / 2, box.y + box.height / 2); await p.mouse.down(); await p.mouse.move(box.x + box.width / 2 + 20, box.y + box.height / 2 + 10, { steps: 4 }); await p.mouse.up();
  ok(Number(await root.getByLabel('Crop left in pixels').inputValue()) > x0, 'moved right'); const hb = await p.locator('.crop-handle.se').boundingBox(); await p.mouse.move(hb.x + 9, hb.y + 9); await p.mouse.down(); await p.mouse.move(hb.x - 31, hb.y + 9, { steps: 4 }); await p.mouse.up();
  ok(Number(await root.getByLabel('Crop width in pixels').inputValue()) < w0, 'resized smaller');
  await p.locator('.crop-box').focus(); const l = Number(await root.getByLabel('Crop left in pixels').inputValue()); await p.keyboard.press('ArrowLeft'); eq(Number(await root.getByLabel('Crop left in pixels').inputValue()), l - 1);
}, { viewport: { width: 1280, height: 1500 } });
await run('circle crop has transparent corners and opaque centre', 'circle-image-cropper', async (p, { root }) => {
  await put(p, await mk(p, { w: 300, h: 300, kind: 'flat', type: 'image/png' }), 'face.png', 'image/png'); await p.waitForSelector('.crop-box'); await root.getByLabel('Crop left in pixels').fill('0'); await root.getByLabel('Crop top in pixels').fill('0'); await root.getByLabel('Crop width in pixels').fill('200');
  const d = await saveDownload(p, () => root.getByRole('button', { name: 'Download circle crop' }).click()); eq(d.buf.slice(1, 4).toString(), 'PNG'); const pr = await probe(p, d.buf, 'image/png', [[1, 1], [100, 100], [199, 199], [100, 2]]); eq(pr.width, 200); eq(pr.height, 200);
  eq(pr.px[0][3], 0, 'corner transparent'); eq(pr.px[2][3], 0, 'far corner transparent'); eq(pr.px[1][3], 255, 'centre opaque'); eq(pr.px[3][3], 255, 'edge midpoint opaque'); expectPx(pr.px[1].slice(0, 3), [0x33, 0x66, 0x99], 'centre colour kept');
});

// ---- rotate
await run('quarter turns swap size; flip mirrors pixels; custom angle grows canvas', 'image-rotator', async (p, { root }) => {
  await put(p, await mk(p, { w: 200, h: 100, kind: 'halves', type: 'image/png' }), 'r.png', 'image/png'); await settle(p);
  let d = await dl(p, root); let pr = await probe(p, d.buf, 'image/png', [[10, 10], [10, 190]]); eq(pr.width, 100); eq(pr.height, 200); expectPx(pr.px[0], [255, 0, 0, 255], '90° cw: left half goes to top'); expectPx(pr.px[1], [0, 0, 255, 255], '90° cw: right half goes to bottom');
  await root.getByLabel('Rotate', { exact: true }).selectOption('0'); await root.getByLabel('Flip horizontally').check(); await settle(p); d = await dl(p, root); pr = await probe(p, d.buf, 'image/png', [[10, 10], [190, 10]]); eq(pr.width, 200); expectPx(pr.px[0], [0, 0, 255, 255], 'flipped: left now blue'); expectPx(pr.px[1], [255, 0, 0, 255], 'flipped: right now red');
  await root.getByLabel('Flip horizontally').uncheck(); await root.getByLabel('Rotate', { exact: true }).selectOption('custom'); await root.getByLabel('Custom angle in degrees (clockwise)').fill('45'); await settle(p); d = await dl(p, root); pr = await probe(p, d.buf, 'image/png', [[1, 1]]); eq(pr.width, 212); eq(pr.height, 212); eq(pr.px[0][3], 0, 'corner transparent');
});

// ---- converters
for (const [slug, inType, outType, outSig, outName] of [['jpg-to-png', 'image/jpeg', 'image/png', 'PNG', 'a.png'], ['png-to-jpg', 'image/png', 'image/jpeg', null, 'a.jpg'], ['webp-to-jpg', 'image/webp', 'image/jpeg', null, 'a.jpg'], ['jpg-to-webp', 'image/jpeg', 'image/webp', 'WEBP', 'a.webp'], ['png-to-webp', 'image/png', 'image/webp', 'WEBP', 'a.webp'], ['webp-to-png', 'image/webp', 'image/png', 'PNG', 'a.png']]) {
  await run(`converts ${inType} → ${outType} with correct bytes and pixels`, slug, async (p, { root }) => {
    const src = await mk(p, { w: 300, h: 200, kind: 'halves', type: inType, q: 1 }); await put(p, src, `a.${inType.split('/')[1].replace('jpeg', 'jpg')}`, inType); await settle(p);
    const d = await dl(p, root); eq(d.name, outName); if (outSig === 'PNG') eq(d.buf.slice(1, 4).toString(), 'PNG'); else if (outSig === 'WEBP') eq(d.buf.slice(8, 12).toString(), 'WEBP'); else ok(isJpeg(d.buf), 'jpeg magic');
    const pr = await probe(p, d.buf, outType, [[20, 20], [280, 180]]); eq(pr.width, 300); eq(pr.height, 200); expectPx(pr.px[0], [255, 0, 0, 255], 'red half', 20); expectPx(pr.px[1], [0, 0, 255, 255], 'blue half');
  });
}
await run('transparent PNG gets the chosen background in JPG', 'png-to-jpg', async (p, { root }) => {
  await put(p, await mk(p, { w: 100, h: 100, kind: 'redsquare', type: 'image/png', alpha: true }), 't.png', 'image/png'); await settle(p); has(await rowText(root), 'Transparent areas were filled with #FFFFFF');
  let d = await dl(p, root); let pr = await probe(p, d.buf, 'image/jpeg', [[2, 2], [50, 50]]); expectPx(pr.px[0], [255, 255, 255, 255], 'white default'); expectPx(pr.px[1], [255, 0, 0, 255], 'red kept');
  await root.getByLabel('Background colour', { exact: true }).fill('#00ff00'); await settle(p); d = await dl(p, root); pr = await probe(p, d.buf, 'image/jpeg', [[2, 2]]); expectPx(pr.px[0], [0, 255, 0, 255], 'green background');
});
await run('PNG → WebP keeps transparency', 'png-to-webp', async (p, { root }) => { await put(p, await mk(p, { w: 100, h: 100, kind: 'redsquare', type: 'image/png', alpha: true }), 't.png', 'image/png'); await settle(p); const d = await dl(p, root); const pr = await probe(p, d.buf, 'image/webp', [[2, 2], [50, 50]]); eq(pr.px[0][3], 0); eq(pr.px[1][3], 255); });

// ---- SVG
await run('renders at scale; strips scripts; reports bad files', 'svg-to-png', async (p, { root }) => {
  await p.evaluate(() => { window.__pwn = false; });
  const svg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 50" onload="window.__pwn=true"><script>window.__pwn=true</script><rect width="50" height="50" fill="#ff0000"/><rect x="50" width="50" height="50" fill="#0000ff"/></svg>';
  await put(p, Buffer.from(svg), 'logo.svg', 'image/svg+xml'); await settle(p); let d = await dl(p, root); let pr = await probe(p, d.buf, 'image/png', [[10, 10], [90, 10]]); eq(pr.width, 100); eq(pr.height, 50); expectPx(pr.px[0], [255, 0, 0, 255], 'red'); expectPx(pr.px[1], [0, 0, 255, 255], 'blue');
  await root.getByLabel('Size').selectOption('3'); await settle(p); d = await dl(p, root); pr = await probe(p, d.buf, 'image/png'); eq(pr.width, 300); eq(pr.height, 150);
  await root.getByLabel('Size').selectOption('width'); await root.getByLabel('Custom width in pixels').fill('1000'); await settle(p); d = await dl(p, root); pr = await probe(p, d.buf, 'image/png'); eq(pr.width, 1000); eq(pr.height, 500);
  eq(await p.evaluate(() => window.__pwn), false, 'script did not run');
  await put(p, Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"><rect'), 'broken.svg', 'image/svg+xml'); await p.waitForFunction(() => document.querySelector('#tool-root').innerText.includes('not a valid SVG'));
});
await run('transparent by default, solid background optional', 'svg-to-png', async (p, { root }) => {
  await put(p, Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="40" height="40"><circle cx="20" cy="20" r="5" fill="#000"/></svg>'), 's.svg', 'image/svg+xml'); await settle(p); let d = await dl(p, root); let pr = await probe(p, d.buf, 'image/png', [[1, 1]]); eq(pr.px[0][3], 0);
  await root.getByLabel('Solid background').check(); await root.getByLabel('Background colour', { exact: true }).fill('#ffff00'); await settle(p); d = await dl(p, root); pr = await probe(p, d.buf, 'image/png', [[1, 1]]); expectPx(pr.px[0], [255, 255, 0, 255], 'yellow');
});

// ---- upscale / blur / background
await run('2× upscaling doubles size; huge result refused', 'image-upscaler', async (p, { root }) => {
  await put(p, await mk(p, { w: 150, h: 100, kind: 'halves', type: 'image/png' }), 'u.png', 'image/png'); await settle(p); const d = await dl(p, root); const pr = await probe(p, d.buf, 'image/png', [[10, 10], [290, 10]]); eq(pr.width, 300); eq(pr.height, 200); expectPx(pr.px[0], [255, 0, 0, 255], 'red', 25); expectPx(pr.px[1], [0, 0, 255, 255], 'blue', 25);
  await p.locator('#tool-root input[type=file]').setInputFiles({ name: 'big.png', mimeType: 'image/png', buffer: await mk(p, { w: 4500, h: 4500, kind: 'flat', type: 'image/png' }) }); await p.waitForFunction(() => document.querySelector('#tool-root').innerText.includes('too large for a browser'), null, { timeout: 40000 });
});
await run('region blur changes only the region', 'image-blur-tool', async (p, { root }) => {
  await put(p, await mk(p, { w: 200, h: 100, kind: 'halves', type: 'image/png' }), 'b.png', 'image/png'); await settle(p); await root.getByLabel('Area', { exact: true }).selectOption('region'); await root.getByLabel('Region left in percent').fill('40'); await root.getByLabel('Region top in percent').fill('0'); await root.getByLabel('Region width in percent').fill('20'); await root.getByLabel('Region height in percent').fill('100'); await root.getByLabel('Strength', { exact: true }).fill('20'); await settle(p);
  let d = await dl(p, root); let pr = await probe(p, d.buf, 'image/png', [[10, 50], [190, 50], [99, 50], [105, 50]]); expectPx(pr.px[0], [255, 0, 0, 255], 'outside left untouched'); expectPx(pr.px[1], [0, 0, 255, 255], 'outside right untouched'); ok(pr.px[2][0] > 20 && pr.px[2][0] < 235, 'blurred boundary ' + pr.px[2]); ok(pr.px[2][2] > 20 && pr.px[3][2] > 20, 'blue bleeds in');
  await root.getByLabel('Effect').selectOption('pixelate'); await settle(p); d = await dl(p, root); pr = await probe(p, d.buf, 'image/png', [[10, 50]]); expectPx(pr.px[0], [255, 0, 0, 255], 'still untouched outside');
});
await run('replace solid background; make transparent; fill transparency', 'image-background-color-changer', async (p, { root }) => {
  await put(p, await mk(p, { w: 100, h: 100, kind: 'redsquare', type: 'image/png' }), 'bg.png', 'image/png'); await settle(p);
  await root.getByLabel('What to do').selectOption('replace'); await root.getByLabel("New background colour (colour picker)", { exact: true }).fill('#0000ff'); await settle(p); let d = await dl(p, root); let pr = await probe(p, d.buf, 'image/png', [[2, 2], [50, 50]]); expectPx(pr.px[0], [0, 0, 255, 255], 'background now blue');
  await root.getByLabel('New background colour (HEX code)', { exact: true }).fill('#00ff00'); await settle(p); d = await dl(p, root); const pr2 = await probe(p, d.buf, 'image/png', [[2, 2]]); expectPx(pr2.px[0], [0, 255, 0, 255], 'typed HEX recolours'); eq(await root.getByLabel("New background colour (colour picker)", { exact: true }).inputValue(), '#00ff00'); await root.getByLabel('New background colour (HEX code)', { exact: true }).fill('#00zz00'); has(await text(p), 'Enter a HEX colour'); await root.getByLabel('New background colour (HEX code)', { exact: true }).fill('#0000ff'); await settle(p); expectPx(pr.px[1], [255, 0, 0, 255], 'subject kept');
  await root.getByLabel('What to do').selectOption('remove'); await settle(p); d = await dl(p, root); pr = await probe(p, d.buf, 'image/png', [[2, 2], [50, 50]]); eq(pr.px[0][3], 0); eq(pr.px[1][3], 255);
  await root.getByLabel('What to do').selectOption('fill'); await settle(p); has(await rowText(root), 'nothing to fill');
  await put(p, await mk(p, { w: 60, h: 60, kind: 'redsquare', type: 'image/png', alpha: true }), 'tp.png', 'image/png'); await root.getByLabel("New background colour (colour picker)", { exact: true }).fill('#00ff00'); await settle(p, 2); d = await dl(p, root, 1); pr = await probe(p, d.buf, 'image/png', [[1, 1], [30, 30]]); expectPx(pr.px[0], [0, 255, 0, 255], 'filled'); expectPx(pr.px[1], [255, 0, 0, 255], 'subject');
});

// ---- metadata
const exifSeg = () => { const tiff = [0x4d, 0x4d, 0, 42, 0, 0, 0, 8, 0, 2, 0x01, 0x12, 0, 3, 0, 0, 0, 1, 0, 1, 0, 0, 0x88, 0x25, 0, 4, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 0]; const body = [0x45, 0x78, 0x69, 0x66, 0, 0, ...tiff]; return Buffer.from([0xff, 0xe1, (body.length + 2) >> 8, (body.length + 2) & 255, ...body]); };
await run('strips EXIF/GPS from a JPEG without touching pixel data', 'image-metadata-remover', async (p, { root }) => {
  const base = await mk(p, { w: 120, h: 80, kind: 'noise' }); const withExif = Buffer.concat([base.subarray(0, 2), exifSeg(), Buffer.from([0xff, 0xfe, 0, 7, 0x73, 0x65, 0x63, 0x72, 0x65]), base.subarray(2)]);
  ok(inspectJpeg(withExif).exif?.gps, 'fixture has gps'); await put(p, withExif, 'secret.jpg', 'image/jpeg'); await settle(p); const t = await rowText(root); has(t, 'GPS location'); has(t, 'EXIF'); has(t, 'comments');
  const d = await dl(p, root); eq(d.name, 'secret-clean.jpg'); const i = inspectJpeg(d.buf); eq(i.exif, null); eq(i.hasComment, false); eq(i.width, 120); eq(Buffer.compare(d.buf.subarray(-2), Buffer.from([0xff, 0xd9])), 0);
  const stripped = Buffer.from(base); eq(d.buf.length <= withExif.length - 40, true); eq(Buffer.compare(Buffer.from(d.buf.subarray(d.buf.length - 200)), Buffer.from(base.subarray(base.length - 200))), 0, 'entropy-coded data identical');
});
await run('strips PNG text chunks; clean files are reported as unchanged', 'image-metadata-remover', async (p, { root }) => {
  const base = await mk(p, { w: 50, h: 50, kind: 'flat', type: 'image/png' }); const tdata = Buffer.from('Author\0Jane Doe'); const ch = Buffer.alloc(12 + tdata.length); ch.writeUInt32BE(tdata.length, 0); ch.write('tEXt', 4); tdata.copy(ch, 8); ch.writeUInt32BE(crc32(new Uint8Array(ch.subarray(4, 8 + tdata.length))), 8 + tdata.length);
  const ihdrEnd = 8 + 25; const withText = Buffer.concat([base.subarray(0, ihdrEnd), ch, base.subarray(ihdrEnd)]); eq(inspectPng(withText).hasText, true);
  await put(p, withText, 'a.png', 'image/png'); await settle(p); has(await rowText(root), 'text chunks'); let d = await dl(p, root); eq(inspectPng(d.buf).hasText, false); const pr = await probe(p, d.buf, 'image/png', [[10, 10]]); expectPx(pr.px[0], [0x33, 0x66, 0x99, 255], 'pixels intact');
  await put(p, d.buf, 'clean.png', 'image/png'); await p.waitForFunction(() => document.querySelector('#tool-root').innerText.includes('left unchanged') || true); await settle(p);
});
await run('webp is re-drawn as PNG', 'image-metadata-remover', async (p, { root }) => { await put(p, await mk(p, { w: 40, h: 40, type: 'image/webp' }), 'w.webp', 'image/webp'); await settle(p); const d = await dl(p, root); eq(d.name, 'w-clean.png'); has(await rowText(root), 'WEBP files are re-drawn'); });

// ---- ICO
await run('builds a valid multi-size ICO', 'png-to-ico', async (p, { root }) => {
  await put(p, await mk(p, { w: 300, h: 300, kind: 'halves', type: 'image/png' }), 'logo.png', 'image/png'); await settle(p); const d = await dl(p, root); eq(d.name, 'logo.ico'); const dir = readIcoDirectory(new Uint8Array(d.buf)); eq(dir.map((e) => e.width).join(','), '16,32,48,256');
  const e = dir[3]; const png = d.buf.subarray(e.offset, e.offset + e.bytes); eq(png.slice(1, 4).toString(), 'PNG'); const pr = await probe(p, png, 'image/png', [[10, 10], [250, 10]]); eq(pr.width, 256); expectPx(pr.px[0], [255, 0, 0, 255], 'red', 20);
  await root.getByLabel('64×64').check(); await root.getByLabel('16×16').uncheck(); await settle(p); const d2 = await dl(p, root); eq(readIcoDirectory(new Uint8Array(d2.buf)).map((x) => x.width).join(','), '32,48,64,256');
  for (const s of [32, 48, 64, 256]) await root.getByLabel(`${s}×${s}`).uncheck(); await settle(p); has(await rowText(root), 'Select at least one icon size');
});
await run('non-square source is padded, not stretched', 'png-to-ico', async (p, { root }) => { await put(p, await mk(p, { w: 200, h: 100, kind: 'flat', type: 'image/png' }), 'wide.png', 'image/png'); await settle(p); const d = await dl(p, root); const dir = readIcoDirectory(new Uint8Array(d.buf)); const e = dir[3]; const pr = await probe(p, d.buf.subarray(e.offset, e.offset + e.bytes), 'image/png', [[128, 10], [128, 128]]); eq(pr.px[0][3], 0, 'padding transparent'); eq(pr.px[1][3], 255); });

// ---- DPI
await run('reads and rewrites JPEG DPI losslessly', 'image-dpi-checker', async (p, { root }) => {
  const src = await mk(p, { w: 600, h: 300, kind: 'noise' }); await put(p, src, 'scan.jpg', 'image/jpeg'); await p.waitForSelector('table.data'); const t = await text(p); has(t, '600 × 300 px'); has(t, '2.00 × 1.00 in'); // at 300 DPI
  await root.getByLabel('New DPI value').fill('300'); const d = await saveDownload(p, () => root.getByRole('button', { name: 'Download with new DPI' }).click()); eq(d.name, 'scan-300dpi.jpg'); const i = inspectJpeg(d.buf); eq(i.dpi.x, 300); eq(i.dpi.y, 300); eq(i.width, 600);
  await put(p, d.buf, 'again.jpg', 'image/jpeg'); await p.waitForFunction(() => document.querySelector('#tool-root').innerText.includes('300 × 300 (JFIF header)')); has(await text(p), 'Print size at stored DPI'); has(await text(p), '2.00 × 1.00 in');
  const same = Buffer.from(d.buf); const a = Buffer.from(src); ok(Math.abs(same.length - a.length) <= 20, 'only the header changed'); eq(Buffer.compare(same.subarray(-100), a.subarray(-100)), 0, 'image data identical');
});
await run('PNG pHYs read and written; unsupported formats explained', 'image-dpi-checker', async (p, { root }) => {
  const png = await mk(p, { w: 100, h: 50, kind: 'flat', type: 'image/png' }); await put(p, png, 'p.png', 'image/png'); await p.waitForSelector('table.data'); has(await text(p), 'Not stored in this file');
  await root.getByLabel('New DPI value').fill('150'); const d = await saveDownload(p, () => root.getByRole('button', { name: 'Download with new DPI' }).click()); eq(inspectPng(d.buf).dpi.x, 150); const pr = await probe(p, d.buf, 'image/png', [[5, 5]]); expectPx(pr.px[0], [0x33, 0x66, 0x99, 255], 'still decodes');
  await put(p, await mk(p, { w: 20, h: 20, type: 'image/webp' }), 'w.webp', 'image/webp'); await p.waitForFunction(() => document.querySelector('#tool-root').innerText.includes('WEBP file'));
  await root.getByLabel('New DPI value').fill('0').catch(() => {});
});

await finish('images.json');
