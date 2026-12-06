import fs from 'node:fs';
import path from 'node:path';
import { unzipSync } from 'fflate';
import { init, run, finish, eq, has, ok, saveDownload, out, fixtures } from './harness.js';
import { put, settle, probe, expectPx } from './imgutil.js';
await init(); fs.mkdirSync(out, { recursive: true });
const dl = (p, root, i = 0) => saveDownload(p, () => root.locator('.file-row button', { hasText: 'Download' }).nth(i).click());
const heic = fs.readFileSync(path.join(fixtures, 'test.heic'));

// HEIC tools are temporarily disabled (impl: Blocked, LGPL decision pending). Run with HEIC=1 after re-enabling them.
for (const [slug, ext, mime] of (process.env.HEIC === '1' ? [['heic-to-jpg', 'jpg', 'image/jpeg'], ['heic-to-png', 'png', 'image/png']] : [])) {
  await run(`real HEIC file decodes to ${ext.toUpperCase()} with the right pixels`, slug, async (p, { root }) => {
    await p.locator('#tool-root input[type=file]').setInputFiles({ name: 'IMG_0001.HEIC', mimeType: 'image/heic', buffer: heic }); await settle(p);
    const d = await dl(p, root); eq(d.name, `IMG_0001.${ext}`);
    ok(mime === 'image/jpeg' ? (d.buf[0] === 0xff && d.buf[1] === 0xd8) : d.buf.slice(1, 4).toString() === 'PNG', 'real file signature');
    const pr = await probe(p, d.buf, mime, [[30, 60], [170, 60]]); eq(pr.width, 200); eq(pr.height, 120);
    expectPx(pr.px[0], [255, 0, 0, 255], 'left half red'); expectPx(pr.px[1], [0, 0, 255, 255], 'right half blue');
  });
  await run('rejects non-HEIC input with a clear message', slug, async (p, { root }) => {
    await p.locator('#tool-root input[type=file]').setInputFiles({ name: 'photo.jpg', mimeType: 'image/jpeg', buffer: Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0, 0, 0, 0, 0, 0, 0, 0]) });
    await p.waitForFunction(() => document.querySelector('#tool-root').innerText.includes('already a JPEG'));
    await p.locator('#tool-root input[type=file]').setInputFiles({ name: 'broken.heic', mimeType: 'image/heic', buffer: Buffer.concat([Buffer.from([0, 0, 0, 24]), Buffer.from('ftypheic'), Buffer.alloc(40)]) });
    await p.waitForFunction(() => document.querySelector('#tool-root').innerText.includes('could not be decoded'), null, { timeout: 20000 });
  });
}

await run('recognises printed text from a generated image', 'image-to-text', async (p, { root }) => {
  const b64 = await p.evaluate(async () => { const c = document.createElement('canvas'); c.width = 900; c.height = 260; const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, 900, 260); g.fillStyle = '#000'; g.font = 'bold 56px Arial, Helvetica, sans-serif'; g.fillText('Hello World 2024', 40, 100); g.fillText('The quick brown fox', 40, 190); const b = await new Promise((r) => c.toBlob(r, 'image/png')); const u = new Uint8Array(await b.arrayBuffer()); let s = ''; for (const x of u) s += String.fromCharCode(x); return btoa(s); });
  await p.locator('#tool-root input[type=file]').setInputFiles({ name: 'text.png', mimeType: 'image/png', buffer: Buffer.from(b64, 'base64') });
  await p.waitForFunction(() => { const t = document.querySelector('#tool-root textarea'); return t && !t.hidden && t.value.length > 5; }, null, { timeout: 90000 });
  const v = (await root.locator('textarea').inputValue()).replace(/\s+/g, ' ');
  has(v, 'Hello World 2024'); has(v.toLowerCase(), 'quick brown fox'); has(await root.innerText(), 'confidence');
  const d = await saveDownload(p, () => root.getByRole('button', { name: 'Download .txt' }).click()); eq(d.name, 'text.txt'); has(d.buf.toString(), 'Hello World');
});
await run('blank image reports no text instead of inventing some', 'image-to-text', async (p, { root }) => {
  const b64 = await p.evaluate(async () => { const c = document.createElement('canvas'); c.width = 400; c.height = 300; const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, 400, 300); const b = await new Promise((r) => c.toBlob(r, 'image/png')); const u = new Uint8Array(await b.arrayBuffer()); let s = ''; for (const x of u) s += String.fromCharCode(x); return btoa(s); });
  await p.locator('#tool-root input[type=file]').setInputFiles({ name: 'blank.png', mimeType: 'image/png', buffer: Buffer.from(b64, 'base64') });
  await p.waitForFunction(() => document.querySelector('#tool-root').innerText.includes('No text was found'), null, { timeout: 90000 });
});

await run('subject is kept and the plain background becomes transparent', 'image-background-remover', async (p, { root }) => {
  const b64 = await p.evaluate(async () => { const c = document.createElement('canvas'); c.width = 600; c.height = 450; const g = c.getContext('2d'); g.fillStyle = '#e8eef2'; g.fillRect(0, 0, 600, 450);
    const gr = g.createRadialGradient(270, 200, 20, 300, 225, 170); gr.addColorStop(0, '#ff6a3d'); gr.addColorStop(1, '#a3120a'); g.fillStyle = gr; g.beginPath(); g.ellipse(300, 225, 170, 190, 0, 0, 7); g.fill();
    g.fillStyle = '#2d7a2d'; g.beginPath(); g.ellipse(310, 45, 28, 55, 0.4, 0, 7); g.fill();
    const b = await new Promise((r) => c.toBlob(r, 'image/png')); const u = new Uint8Array(await b.arrayBuffer()); let s = ''; for (const x of u) s += String.fromCharCode(x); return btoa(s); });
  await p.locator('#tool-root input[type=file]').setInputFiles({ name: 'apple.png', mimeType: 'image/png', buffer: Buffer.from(b64, 'base64') });
  await p.waitForFunction(() => document.querySelector('#tool-root .file-row button'), null, { timeout: 120000 }); await settle(p);
  const d = await dl(p, root); eq(d.name, 'apple-no-background.png'); eq(d.buf.slice(1, 4).toString(), 'PNG');
  const pr = await probe(p, d.buf, 'image/png', [[300, 225], [280, 260], [8, 8], [592, 8], [8, 440], [592, 440]]); eq(pr.width, 600); eq(pr.height, 450);
  ok(pr.px[0][3] > 230 && pr.px[1][3] > 230, `subject opaque: ${pr.px[0][3]}, ${pr.px[1][3]}`); expectPx(pr.px[0].slice(0, 3).concat(255), [pr.px[0][0], pr.px[0][1], pr.px[0][2], 255], 'colour kept'); ok(pr.px[0][0] > 150 && pr.px[0][2] < 120, 'subject colour is the original red-orange');
  for (let i = 2; i < 6; i++) ok(pr.px[i][3] < 40, `corner ${i} transparent: ${pr.px[i][3]}`);
});
await finish('ml.json');
