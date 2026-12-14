import { createRequire } from 'node:module';
import path from 'node:path';
import { serve } from '../../scripts/serve.js';
const require = createRequire(import.meta.url);
export const pw = require('playwright');
export const dist = path.resolve(import.meta.dirname, '../../dist');
export async function start(port = 4399) {
  const server = await serve(dist, port);
  const browser = await pw.chromium.launch({ args: ['--no-sandbox'], env: { ...process.env, LC_ALL: 'C.UTF-8', LANG: 'C.UTF-8' } });
  return { base: `http://localhost:${port}`, browser, async close() { await browser.close(); server.close(); } };
}
/** Opens a page and collects console errors, page errors and CSP violations. */
export async function open(browser, url, opts = {}) {
  const context = await browser.newContext({ viewport: opts.viewport || { width: 1280, height: 900 }, acceptDownloads: true, permissions: opts.permissions || [], ...(opts.context || {}) });
  const page = await context.newPage(); const errors = [];
  page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push('console: ' + m.text()); });
  page.on('requestfailed', (r) => { if (/favicon/.test(r.url())) return; if (r.resourceType() === 'image' && /ERR_ABORTED/.test(r.failure()?.errorText || '')) return; /* an image still loading when the test navigates away is cancelled by the browser: not an error */ errors.push('requestfailed: ' + r.url()); });
  if (opts.init) await opts.init(page);
  await page.goto(url, { waitUntil: 'load' });
  return { page, context, errors };
}
export const results = [];
export function record(name, ok, detail = '') { results.push({ name, ok, detail }); console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? '  – ' + detail : ''}`); }
