// Measures real page weight and Core Web Vitals-style metrics on the built site (dist/) with headless Chromium.
// Usage: npm run build && node scripts/perf-check.mjs   (writes tests/e2e/output/perf.json)
// Numbers come from a local static server with no network latency, so use them for page weight and layout
// stability (CLS) and for spotting heavy requests, not as a prediction of real-world load time.
import fs from 'node:fs';
import zlib from 'node:zlib';
import { start } from '../tests/e2e/lib.js';

const PAGES = ['/', '/tools/', '/image-compressor/', '/qr-code-generator/', '/merge-pdf/', '/image-background-remover/', '/image-to-text/', '/json-formatter/', '/word-counter/'];
const app = await start(Number(process.env.PERF_PORT || 4410));
const rows = [];
for (const [label, vp, mobile] of [['desktop', { width: 1280, height: 800 }, false], ['mobile', { width: 390, height: 844 }, true]]) {
  for (const p of PAGES) {
    const ctx = await app.browser.newContext({ viewport: vp, isMobile: mobile, deviceScaleFactor: mobile ? 2 : 1 });
    const page = await ctx.newPage(); const reqs = [];
    page.on('response', async (r) => { try { const b = await r.body(); reqs.push({ url: r.url().replace(app.base, ''), type: r.request().resourceType(), bytes: b.length, gzip: /text|javascript|json|svg|wasm|css|html/.test(r.headers()['content-type'] || '') ? zlib.gzipSync(b).length : b.length }); } catch {} });
    await page.addInitScript(() => {
      window.__m = { lcp: 0, cls: 0 };
      new PerformanceObserver((l) => { for (const e of l.getEntries()) window.__m.lcp = e.startTime; }).observe({ type: 'largest-contentful-paint', buffered: true });
      new PerformanceObserver((l) => { for (const e of l.getEntries()) if (!e.hadRecentInput) window.__m.cls += e.value; }).observe({ type: 'layout-shift', buffered: true });
    });
    await page.goto(app.base + p, { waitUntil: 'load' });
    await page.waitForFunction(() => { const r = document.getElementById('tool-root'); return !r || !r.querySelector('.tool-loading'); }, null, { timeout: 20000 });
    await page.waitForTimeout(800);
    const m = await page.evaluate(() => ({ ...window.__m, nav: (() => { const n = performance.getEntriesByType('navigation')[0]; return { dcl: n.domContentLoadedEventEnd, load: n.loadEventEnd }; })() }));
    const sum = (f) => reqs.filter(f).reduce((a, r) => a + r.gzip, 0);
    const heavy = reqs.filter((r) => /ort|tesseract|pdf\.|libheif|\.wasm|\.onnx|traineddata/i.test(r.url)).map((r) => r.url);
    rows.push({ page: p, view: label, requests: reqs.length, transferGzipKB: +(sum(() => true) / 1024).toFixed(1), jsKB: +(sum((r) => r.type === 'script') / 1024).toFixed(1), cssKB: +(sum((r) => r.type === 'stylesheet') / 1024).toFixed(1), imgKB: +(sum((r) => r.type === 'image') / 1024).toFixed(1), lcpMs: Math.round(m.lcp), cls: +m.cls.toFixed(4), dclMs: Math.round(m.nav.dcl), loadMs: Math.round(m.nav.load), heavyRequests: heavy });
    await ctx.close();
  }
}
await app.close();
console.table(rows.map(({ heavyRequests, ...r }) => ({ ...r, heavy: heavyRequests.length })));
for (const r of rows) if (r.heavyRequests.length) console.log(`${r.view} ${r.page}: heavy -> ${r.heavyRequests.join(', ')}`);
fs.mkdirSync('tests/e2e/output', { recursive: true }); fs.writeFileSync('tests/e2e/output/perf.json', JSON.stringify(rows, null, 1));
