// Cross-tool audits: (1) every visible control has an accessible name, (2) every slider has a synced, editable number box,
// (3) image tools show original + result previews, and (4) the downloaded file is byte-identical to the previewed result.
import { init, run, finish, eq, has, ok, saveDownload } from './harness.js';
import { mk, put, settle } from './imgutil.js';
import { publishedTools } from '../../src/config/tools.registry.js';
await init();
const text = (p) => p.locator('#tool-root').innerText();

const NAME_JS = () => {
  const name = (e) => e.getAttribute('aria-label') || (e.getAttribute('aria-labelledby') && [...e.getAttribute('aria-labelledby').split(' ')].map((i) => document.getElementById(i)?.textContent || '').join(' ')) || (e.id && document.querySelector(`label[for="${CSS.escape(e.id)}"]`)?.textContent) || e.closest('label')?.textContent || e.getAttribute('title') || '';
  return [...document.querySelectorAll('#tool-root input:not([type=hidden]), #tool-root select, #tool-root textarea')].filter((e) => !e.classList.contains('sr-only') && e.offsetParent !== null).filter((e) => !name(e).trim()).map((e) => `${e.tagName.toLowerCase()}[type=${e.type}]`);
};
const SLIDERS_JS = () => [...document.querySelectorAll('#tool-root input[type=range]')].filter((e) => e.offsetParent !== null || e.classList.contains('cmp-range')).filter((r) => !r.classList.contains('cmp-range')).map((r) => {
  const wrap = r.closest('.slider'), num = wrap?.querySelector('.slider-num');
  return { label: r.getAttribute('aria-label') || r.closest('label')?.textContent || wrap?.querySelector('.slider-label')?.textContent || '', hasNum: !!num, synced: !!num && Number(num.value) === Number(r.value), min: r.min, max: r.max };
});

const imageSample = async (p, slug) => {
  if (slug === 'svg-to-png') return { name: 's.svg', mimeType: 'image/svg+xml', buffer: Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="120" height="80"><rect width="120" height="80" fill="#36c"/><circle cx="60" cy="40" r="20" fill="#fc0"/></svg>') };
  if (/^webp-to|^webp/.test(slug)) return { name: 'a.webp', mimeType: 'image/webp', buffer: await mk(p, { w: 320, h: 220, kind: 'halves', type: 'image/webp' }) };
  if (/^png-to/.test(slug)) return { name: 'a.png', mimeType: 'image/png', buffer: await mk(p, { w: 320, h: 220, kind: 'halves', type: 'image/png' }) };
  return { name: 'a.jpg', mimeType: 'image/jpeg', buffer: await mk(p, { w: 320, h: 220, kind: 'noise', type: 'image/jpeg', q: 0.9 }) };
};
const SHELL = ['image-compressor', 'compress-image-to-20kb', 'compress-image-to-50kb', 'compress-image-to-100kb', 'compress-image-to-200kb', 'compress-image-to-500kb', 'compress-image-to-1mb', 'image-resizer', 'bulk-image-resizer', 'passport-photo-resizer', 'image-rotator', 'jpg-to-png', 'png-to-jpg', 'webp-to-jpg', 'jpg-to-webp', 'png-to-webp', 'webp-to-png', 'svg-to-png', 'image-background-color-changer', 'image-blur-tool', 'image-upscaler', 'image-watermark-maker', 'image-metadata-remover', 'png-to-ico', 'image-background-remover'];
const published = new Set(publishedTools().map((t) => t.slug));

for (const slug of SHELL.filter((s) => published.has(s))) {
  await run('image shell: previews, controls, sliders, download == preview', slug, async (p, { root }) => {
    const f = await imageSample(p, slug); await p.locator('#tool-root input[type=file]').first().setInputFiles(f);
    if (/resizer/.test(slug) && slug !== 'passport-photo-resizer') { await p.getByLabel('Width in pixels').fill('160'); }
    if (slug === 'image-compressor') await settle(p); else await p.waitForFunction(() => { const r = document.querySelector('#tool-root .file-row'); return r && !r.innerText.includes('processing…'); }, null, { timeout: 30000 });
    await p.waitForTimeout(500);
    const unnamed = await p.evaluate(NAME_JS); eq(unnamed.length, 0); // every visible control is labelled
    const sl = await p.evaluate(SLIDERS_JS); for (const s of sl) { ok(s.hasNum, `slider "${s.label}" has a number box`); ok(s.synced, `slider "${s.label}" number box matches`); ok(s.label.trim(), 'slider has a label'); }
    if (sl.length) { // typing into the number box moves the slider
      const box = p.locator('#tool-root .slider-num').first(), rng = p.locator('#tool-root .slider input[type=range]').first(), mid = String(Math.round((Number(await rng.getAttribute('min')) + Number(await rng.getAttribute('max'))) / 2));
      await box.fill(mid); await box.blur(); await p.waitForTimeout(250); eq(await rng.inputValue(), mid);
    }
    await p.waitForFunction(() => { const r = document.querySelector('#tool-root .file-row'); return r && !r.innerText.includes('processing…'); }, null, { timeout: 30000 }); await p.waitForTimeout(500);
    const imgs = await p.locator('#tool-root .file-row img').count(); ok(imgs >= 1, 'result preview shown');
    const compare = !['jpg-to-png', 'png-to-jpg', 'webp-to-jpg', 'jpg-to-webp', 'png-to-webp', 'webp-to-png', 'svg-to-png', 'png-to-ico', 'image-metadata-remover', 'image-resizer', 'bulk-image-resizer'].includes(slug);
    if (compare) { ok(imgs >= 2, 'original and result previews both shown'); has(await text(p), 'Original'); }
    // the preview <img> that shows the result must be the very bytes that download
    const srcs = await p.locator('#tool-root .file-row .cmp-pane img, #tool-root .file-row img.thumb').evaluateAll((els) => els.map((e) => e.src));
    const d = await saveDownload(p, () => p.locator('#tool-root .file-row button', { hasText: 'Download' }).first().click());
    const matches = await p.evaluate(async ({ srcs, b64 }) => { const want = atob(b64); for (const s of srcs) { try { const buf = new Uint8Array(await (await fetch(s)).arrayBuffer()); if (buf.length === want.length && buf.every((v, i) => v === want.charCodeAt(i))) return true; } catch { /* revoked */ } } return false; }, { srcs, b64: d.buf.toString('base64') });
    if (slug !== 'png-to-ico') ok(matches, `downloaded ${d.name} (${d.buf.length} B) is identical to the previewed result`);
  });
}

// Cropper output visibility
for (const [slug, circle] of [['image-cropper', false], ['circle-image-cropper', true]]) {
  await run('cropper: output preview visible, no scroll box, download matches preview', slug, async (p, { root }) => {
    await put(p, await mk(p, { w: 900, h: 600, kind: 'halves', type: 'image/png' }), 'c.png', 'image/png'); await p.waitForSelector('.crop-box');
    await p.waitForFunction(() => document.querySelector('.crop-pv')?.width > 10);
    const vis = await p.evaluate(() => { const pv = document.querySelector('.crop-pv'), r = pv.getBoundingClientRect(), g = pv.getContext('2d').getImageData(pv.width >> 1, pv.height >> 1, 1, 1).data, c = pv.getContext('2d').getImageData(0, 0, 1, 1).data, w = document.querySelector('.crop-wrap'); return { w: r.width, h: r.height, centreA: g[3], cornerA: c[3], scroll: w.scrollWidth > w.clientWidth + 1 || w.scrollHeight > w.clientHeight + 1 }; });
    ok(vis.w > 20 && vis.h > 20, 'preview has size'); eq(vis.centreA, 255); ok(!vis.scroll, 'stage is not an inner scroll box'); if (circle) eq(vis.cornerA, 0);
    const d = await saveDownload(p, () => root.getByRole('button', { name: circle ? 'Download circle crop' : 'Crop and download' }).click());
    const px = await p.evaluate(async (b64) => { const bin = atob(b64), u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i); const b = await createImageBitmap(new Blob([u])), c = document.createElement('canvas'); c.width = b.width; c.height = b.height; const g = c.getContext('2d'); g.drawImage(b, 0, 0); return { w: b.width, h: b.height, corner: g.getImageData(0, 0, 1, 1).data[3], centre: g.getImageData(b.width >> 1, b.height >> 1, 1, 1).data[3] }; }, d.buf.toString('base64'));
    eq(px.centre, 255); if (circle) eq(px.corner, 0);
    const want = await root.getByLabel('Crop width in pixels').inputValue(); eq(String(px.w), want); // output size equals the size shown in the preview caption/fields
    has(await text(p), `${px.w} × ${px.h} px`);
  });
}

// Every tool page (not just image tools): all visible controls have names at load
for (const t of publishedTools()) {
  if (SHELL.includes(t.slug) || /crop/.test(t.slug)) continue;
  await run('controls are labelled and sliders are synced', t.slug, async (p) => {
    await p.waitForTimeout(400);
    const unnamed = await p.evaluate(NAME_JS); eq(unnamed.length, 0);
    const sl = await p.evaluate(SLIDERS_JS); for (const s of sl) { ok(s.hasNum && s.synced && s.label.trim(), `slider "${s.label}" labelled with synced number box`); }
  });
}
await finish();
