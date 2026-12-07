// Builds the before/after demo images by running the REAL tools in a browser on original sample drawings.
// Nothing is mocked: every "after" file is the downloaded output of the tool on the built site.
// Usage: npm run build && node scripts/make-demo-images.mjs   (writes public/images/demos/*.webp and src/content/demo-data.json)
import fs from 'node:fs';
import path from 'node:path';
import { start } from '../tests/e2e/lib.js';
const root = path.resolve(import.meta.dirname, '..');
const outDir = path.join(root, 'public/images/demos'); fs.mkdirSync(outDir, { recursive: true });
const app = await start(4420);
const ctx = await app.browser.newContext({ viewport: { width: 1280, height: 1800 }, acceptDownloads: true });
const data = {};

// ---- original sample drawings (canvas, no external images)
const scenes = {
  plant: `(c,g)=>{g.fillStyle='#e8eef4';g.fillRect(0,0,640,480);
    g.fillStyle='#c2410c';g.beginPath();g.moveTo(230,330);g.lineTo(410,330);g.lineTo(385,450);g.lineTo(255,450);g.closePath();g.fill();
    g.fillStyle='#9a3412';g.fillRect(222,318,196,26);
    const leaf=(x,y,a,s,col)=>{g.save();g.translate(x,y);g.rotate(a);g.fillStyle=col;g.beginPath();g.ellipse(0,-s/2,s/4,s/2,0,0,7);g.fill();g.restore();};
    [[-0.9,120,'#15803d'],[-0.45,150,'#16a34a'],[0,170,'#166534'],[0.45,150,'#16a34a'],[0.9,120,'#15803d'],[-0.2,110,'#22c55e'],[0.25,115,'#22c55e']].forEach(([a,s,col])=>leaf(320,325,a,s,col));}`,
  card: `(c,g)=>{g.fillStyle='#dbe4ee';g.fillRect(0,0,640,480);
    g.fillStyle='#ffffff';g.beginPath();g.roundRect(70,110,500,260,22);g.fill();
    g.fillStyle='#2563eb';g.fillRect(70,110,500,56);g.fillStyle='#ffffff';g.font='700 26px sans-serif';g.fillText('SAMPLE MEMBER CARD',96,147);
    g.fillStyle='#94a3b8';g.beginPath();g.arc(140,250,40,0,7);g.fill();g.fillStyle='#e2e8f0';g.beginPath();g.arc(140,238,16,0,7);g.fill();g.fillRect(110,262,60,30);
    g.fillStyle='#0f172a';g.font='600 24px sans-serif';g.fillText('Alex Example',215,230);g.font='500 20px monospace';g.fillText('ID  0000 1111 2222',215,285);g.fillStyle='#64748b';g.font='500 18px sans-serif';g.fillText('Not a real card. Sample drawing.',215,330);}`,
  grain: `(c,g)=>{const gr=g.createLinearGradient(0,0,640,480);gr.addColorStop(0,'#0ea5e9');gr.addColorStop(.5,'#a78bfa');gr.addColorStop(1,'#f97316');g.fillStyle=gr;g.fillRect(0,0,640,480);
    let s=7;const r=()=>{s=(s*1103515245+12345)&0x7fffffff;return s/0x7fffffff;};
    for(let i=0;i<5200;i++){g.fillStyle='rgba('+(r()*255|0)+','+(r()*255|0)+','+(r()*255|0)+',.35)';const x=r()*640,y=r()*480,w=2+r()*14;g.fillRect(x,y,w,w);}
    g.fillStyle='rgba(255,255,255,.85)';g.beginPath();g.arc(320,240,120,0,7);g.fill();g.fillStyle='#0f172a';g.font='800 56px sans-serif';g.textAlign='center';g.fillText('SAMPLE',320,258);}`,
};
const make = async (p, name, type = 'image/png', q = 0.95) => {
  const b64 = await p.evaluate(async ({ fn, type, q }) => { const c = document.createElement('canvas'); c.width = 640; c.height = 480; const g = c.getContext('2d'); eval(fn)(c, g); const b = await new Promise((r) => c.toBlob(r, type, q)); const u = new Uint8Array(await b.arrayBuffer()); let s = ''; for (const x of u) s += String.fromCharCode(x); return btoa(s); }, { fn: scenes[name], type, q });
  return Buffer.from(b64, 'base64');
};
const toWebp = async (p, buf, mime, w, q = 0.82) => { const o = await p.evaluate(async ({ b64, mime, w, q }) => { const bin = atob(b64), u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i); const bmp = await createImageBitmap(new Blob([u], { type: mime })); const c = document.createElement('canvas'); c.width = w; c.height = Math.round(bmp.height * w / bmp.width); c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height); const b = await new Promise((r) => c.toBlob(r, 'image/webp', q)); const out = new Uint8Array(await b.arrayBuffer()); let s = ''; for (const x of out) s += String.fromCharCode(x); return { b64: btoa(s), w: c.width, h: c.height }; }, { b64: buf.toString('base64'), mime, w, q }); return { buf: Buffer.from(o.b64, 'base64'), w: o.w, h: o.h }; };
const save = async (p, slug, kind, buf, mime, w = 480) => { const o = await toWebp(p, buf, mime, w); const f = `${slug}-${kind}.webp`; fs.writeFileSync(path.join(outDir, f), o.buf); return { file: `/images/demos/${f}`, width: o.w, height: o.h, webpBytes: o.buf.length }; };
const useTool = async (slug, name, buf, mime, act) => {
  const p = await ctx.newPage(); await p.goto(app.base + '/' + slug + '/'); await p.waitForFunction(() => !document.querySelector('#tool-root .tool-loading'));
  await p.locator('#tool-root input[type=file]').first().setInputFiles({ name, mimeType: mime, buffer: buf }); await p.waitForSelector('#tool-root .file-row button', { timeout: 120000 });
  if (act) await act(p); await p.waitForTimeout(900); await p.waitForFunction(() => ![...document.querySelectorAll('#tool-root .file-row')].some((r) => r.innerText.includes('processing')), null, { timeout: 60000 });
  const [d] = await Promise.all([p.waitForEvent('download'), p.locator('#tool-root .file-row button', { hasText: 'Download' }).first().click()]); const f = path.join(outDir, '.tmp-dl'); await d.saveAs(f); const out = fs.readFileSync(f); fs.unlinkSync(f); return { p, out, name: d.suggestedFilename() };
};

// 1. Background remover (real U²-Net-P model run in the browser)
{ const p0 = await ctx.newPage(); await p0.goto(app.base + '/'); const src = await make(p0, 'plant'); const r = await useTool('image-background-remover', 'plant.png', src, 'image/png');
  const before = await save(r.p, 'image-background-remover', 'before', src, 'image/png'), after = await save(r.p, 'image-background-remover', 'after', r.out, 'image/png');
  data['image-background-remover'] = { before, after, beforeAlt: 'Original sample drawing of a potted plant on a plain grey-blue background', afterAlt: 'The same drawing after the background was removed: the plant is kept and the background is transparent, shown on a checkerboard', note: 'Sample drawing made for this site, processed by the Image Background Remover.', bytes: { before: src.length, after: r.out.length } }; }
// 2. Blur: hide the ID number on a sample card
{ const p0 = await ctx.newPage(); await p0.goto(app.base + '/'); const src = await make(p0, 'card'); const r = await useTool('image-blur-tool', 'card.png', src, 'image/png', async (p) => { await p.getByLabel('Area').selectOption('region'); await p.getByLabel('Region left in percent').fill('33'); await p.getByLabel('Region top in percent').fill('52'); await p.getByLabel('Region width in percent').fill('50'); await p.getByLabel('Region height in percent').fill('14'); await p.getByLabel('Strength').fill('25'); });
  const before = await save(r.p, 'image-blur-tool', 'before', src, 'image/png'), after = await save(r.p, 'image-blur-tool', 'after', r.out, 'image/png');
  data['image-blur-tool'] = { before, after, beforeAlt: 'Sample member card drawing with a readable ID number', afterAlt: 'The same card after the ID number area was blurred; the rest of the card is unchanged', note: 'Fictional card drawn for this site; region blur applied with the Image Blur Tool.', bytes: { before: src.length, after: r.out.length } }; }
// 3. Background colour changer
{ const p0 = await ctx.newPage(); await p0.goto(app.base + '/'); const src = await make(p0, 'plant'); const r = await useTool('image-background-color-changer', 'plant.png', src, 'image/png', async (p) => { await p.getByLabel('What to do').selectOption('replace'); await p.getByLabel('New background colour').fill('#2563eb'); });
  const before = await save(r.p, 'image-background-color-changer', 'before', src, 'image/png'), after = await save(r.p, 'image-background-color-changer', 'after', r.out, 'image/png');
  data['image-background-color-changer'] = { before, after, beforeAlt: 'Sample plant drawing on a pale grey-blue background', afterAlt: 'The same drawing with the background replaced by solid blue', note: 'Sample drawing made for this site; background replaced with the Image Background Color Changer (tolerance and edge softness at defaults).', bytes: { before: src.length, after: r.out.length } }; }
// 4. Compressor on a grainy sample (the real size change is measured, not estimated)
{ const p0 = await ctx.newPage(); await p0.goto(app.base + '/'); const src = await make(p0, 'grain', 'image/jpeg', 0.98); const r = await useTool('image-compressor', 'sample.jpg', src, 'image/jpeg');
  const before = await save(r.p, 'image-compressor', 'before', src, 'image/jpeg'), after = await save(r.p, 'image-compressor', 'after', r.out, 'image/jpeg');
  data['image-compressor'] = { before, after, beforeAlt: 'Sample abstract drawing with fine grain, saved as a high-quality JPG', afterAlt: 'The same drawing after compression with default settings; it looks nearly identical but the file is smaller', note: 'Sample drawing made for this site, compressed with the default Image Compressor settings. The pictures shown are small WebP previews; the byte sizes are those of the real full-size files.', bytes: { before: src.length, after: r.out.length } }; }
await app.close();
fs.writeFileSync(path.join(root, 'src/content/demo-data.json'), JSON.stringify(data, null, 1) + '\n');
for (const [k, v] of Object.entries(data)) console.log(k, 'before', v.bytes.before, 'after', v.bytes.after, 'webp', v.before.webpBytes, v.after.webpBytes);
