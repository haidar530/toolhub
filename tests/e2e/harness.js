// Tiny functional-test harness on top of Playwright.
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { start, open, record, results } from './lib.js';
export const require = createRequire(import.meta.url);
export { record, results };
export const fixtures = path.resolve(import.meta.dirname, '../fixtures');
export const out = path.resolve(import.meta.dirname, 'output');
let app;
export async function init() { app = await start(Number(process.env.E2E_PORT || 4400)); return app; }
export async function run(name, slug, fn, opts = {}) {
  const url0 = slug === '' ? '/' : '/' + slug + '/';
  if (process.env.ONLY && !new RegExp(process.env.ONLY).test(slug)) return;
  const { page, context, errors } = await open(app.browser, app.base + url0, { permissions: ['clipboard-read', 'clipboard-write'], ...opts });
  try {
    if (slug !== '') await page.waitForFunction(() => { const r = document.getElementById('tool-root'); return !r || !r.querySelector('.tool-loading'); }, null, { timeout: 15000 });
    await fn(page, { root: page.locator('#tool-root'), base: app.base, browser: app.browser });
    const real = errors.filter((e) => !(opts.allowErrors || []).some((a) => e.includes(a)));
    if (real.length) throw new Error('runtime errors: ' + real.join(' | ').slice(0, 300));
    record(`${slug}: ${name}`, true);
  } catch (e) { record(`${slug}: ${name}`, false, String(e.message).split('\n')[0].slice(0, 300)); }
  await context.close();
}
export async function finish(file) {
  await app.close(); const failed = results.filter((r) => !r.ok); console.log(`\n${results.length - failed.length}/${results.length} passed`);
  fs.mkdirSync(out, { recursive: true }); fs.writeFileSync(path.join(out, file), JSON.stringify(results, null, 1)); process.exit(failed.length ? 1 : 0);
}
export const eq = (a, b, msg = '') => { if (a !== b) throw new Error(`${msg} expected ${JSON.stringify(b)} but got ${JSON.stringify(a)}`); };
export const has = (hay, needle, msg = '') => { if (!String(hay).includes(needle)) throw new Error(`${msg} expected text to include ${JSON.stringify(needle)} but got ${JSON.stringify(String(hay).slice(0, 200))}`); };
export const ok = (c, msg) => { if (!c) throw new Error(msg || 'assertion failed'); };
export async function saveDownload(page, clickFn, name) { const [d] = await Promise.all([page.waitForEvent('download', { timeout: 15000 }), clickFn()]); const f = path.join(out, name || d.suggestedFilename()); await d.saveAs(f); return { file: f, name: d.suggestedFilename(), buf: fs.readFileSync(f) }; }
