// Loads every published page, checks for runtime errors and mobile overflow.
import fs from 'node:fs';
import { start, open, record, results } from './lib.js';
import { publishedTools } from '../../src/config/tools.registry.js';
import { categories } from '../../src/config/categories.js';
const app = await start();
const paths = ['/', '/tools/', '/blog/', '/about/', '/contact/', '/privacy-policy/', '/terms-of-use/', '/disclaimer/', '/nonexistent-page/', ...categories.map((c) => `/${c.slug}/`), ...publishedTools().map((t) => t.url)];
for (const p of paths) {
  for (const vp of [{ width: 1280, height: 900 }, { width: 375, height: 800 }]) {
    const { page, context, errors } = await open(app.browser, app.base + p, { viewport: vp });
    try {
      const isTool = publishedTools().some((t) => t.url === p);
      if (isTool) await page.waitForFunction(() => { const r = document.getElementById('tool-root'); return r && !r.querySelector('.tool-loading'); }, null, { timeout: 15000 });
      const info = await page.evaluate(() => ({ h1: document.querySelectorAll('h1').length, overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth, toolErr: !!document.querySelector('#tool-root .status.err:not([hidden])') }));
      const problems = [];
      if (info.h1 !== 1) problems.push(`h1 count ${info.h1}`);
      if (info.overflow > 1) problems.push(`horizontal overflow ${info.overflow}px`);
      if (info.toolErr) problems.push('tool shows error state');
      const expected404 = p === '/nonexistent-page/';
      const errs = errors.filter((e) => !(expected404 && /404/.test(e)));
      if (errs.length) problems.push(...errs.map((e) => e.slice(0, 160)));
      record(`smoke ${p} @${vp.width}`, !problems.length, problems.join('; '));
    } catch (e) { record(`smoke ${p} @${vp.width}`, false, e.message.split('\n')[0]); }
    await context.close();
  }
}
await app.close();
const failed = results.filter((r) => !r.ok); console.log(`\n${results.length - failed.length}/${results.length} passed`);
fs.writeFileSync(new URL('./output/smoke.json', import.meta.url), JSON.stringify(results, null, 1));
process.exit(failed.length ? 1 : 0);
