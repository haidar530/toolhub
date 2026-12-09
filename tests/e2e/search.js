// Search combobox (header dialog + home hero) and chips markup: ARIA state, keyboard navigation, navigation to a result.
import fs from 'node:fs';
import path from 'node:path';
import { init, run, finish, eq, has, ok } from './harness.js';
await init();
const exp = (loc) => loc.getAttribute('aria-expanded');

await run('static markup: no combobox on type=search, no aria-expanded on search inputs, chips are a labelled group', '', async (p, { base }) => {
  const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(d, e.name)) : e.name.endsWith('.html') ? [path.join(d, e.name)] : []));
  const files = walk(path.resolve('dist')); ok(files.length > 100, 'scanned ' + files.length + ' pages'); let combos = 0, chips = 0;
  for (const f of files) { const html = fs.readFileSync(f, 'utf8'); for (const m of html.matchAll(/<input\b[^>]*>/g)) { const t = m[0]; if (/type="search"/.test(t)) ok(!/role="combobox"|aria-expanded/.test(t), `${f}: search input must not carry combobox/aria-expanded`); if (/role="combobox"/.test(t)) { combos++; ok(/type="text"/.test(t) && /aria-expanded="false"/.test(t) && /aria-controls=/.test(t), `${f}: combobox is a text input with initial aria-expanded=false`); } } for (const m of html.matchAll(/<div class="chips"[^>]*>/g)) { chips++; ok(/role="group"/.test(m[0]) && /aria-label=/.test(m[0]), `${f}: chips group`); } }
  ok(combos >= files.length, 'every page has a header combobox: ' + combos); ok(chips >= 1, 'chips found');
});
await run('home hero search: aria-expanded follows the results, arrow keys move the active option, Escape collapses, Enter opens the tool', '', async (p) => {
  const input = p.locator('#hero-q'); eq(await input.getAttribute('type'), 'text'); eq(await input.getAttribute('role'), 'combobox'); eq(await exp(input), 'false');
  await input.click(); await input.fill('compress'); await p.waitForFunction(() => document.querySelector('#hero-suggest a[role=option]')); eq(await exp(input), 'true');
  const n = await p.locator('#hero-suggest a[role=option]').count(); ok(n >= 2, 'several results: ' + n); const id0 = await input.getAttribute('aria-activedescendant'); await input.press('ArrowDown'); const id1 = await input.getAttribute('aria-activedescendant'); ok(id0 && id1 && id0 !== id1, 'active option moved'); eq(await p.locator(`#${id1}`).getAttribute('aria-selected'), 'true'); await input.press('ArrowUp'); eq(await input.getAttribute('aria-activedescendant'), id0);
  await input.press('Escape'); eq(await exp(input), 'false'); ok(!(await p.locator('#hero-suggest').isVisible()), 'list hidden'); eq(await input.getAttribute('aria-activedescendant'), null);
  await input.fill(''); await input.fill('qr'); await p.waitForFunction(() => document.querySelector('#hero-suggest a[role=option]')); eq(await exp(input), 'true'); await input.fill(''); eq(await exp(input), 'false');
  await input.fill('zzzzqqqq'); await p.waitForFunction(() => document.querySelector('#hero-suggest .empty')); eq(await exp(input), 'false'); has(await p.locator('#hero-suggest').innerText(), 'No tools found');
  await input.fill('word counter'); await p.waitForFunction(() => document.querySelector('#hero-suggest a[role=option]')); const href = await p.locator('#hero-suggest a[role=option]').first().getAttribute('href'); await Promise.all([p.waitForURL((u) => u.pathname === href), input.press('Enter')]);
});
await run('header search dialog: opens with / and button, aria-expanded tracks results, closes with Escape', 'json-formatter', async (p) => {
  const input = p.locator('#search-input'); eq(await exp(input), 'false'); eq(await input.getAttribute('type'), 'text');
  await p.keyboard.press('/'); await p.waitForFunction(() => document.querySelector('#search-dialog')?.open); await input.fill('pdf'); await p.waitForFunction(() => document.querySelector('#search-results a[role=option]')); eq(await exp(input), 'true'); ok(await input.getAttribute('aria-activedescendant'), 'active option set');
  await input.press('ArrowDown'); await input.press('ArrowDown'); const id = await input.getAttribute('aria-activedescendant'); eq(await p.locator(`#${id}`).getAttribute('aria-selected'), 'true');
  await input.press('Escape'); await p.waitForFunction(() => !document.querySelector('#search-dialog').open && document.querySelector('#search-input').getAttribute('aria-expanded') === 'false'); eq(await exp(input), 'false');
  await p.locator('[data-search-open]').first().click(); await p.waitForFunction(() => document.querySelector('#search-dialog').open); eq(await exp(input), 'true'); // previous results are shown again
  await input.fill('qr code'); await p.waitForFunction(() => document.querySelector('#search-results a[role=option]')); const href = await p.locator('#search-results a[role=option]').first().getAttribute('href'); await Promise.all([p.waitForURL((u) => u.pathname === href), input.press('Enter')]);
});
await run('header search dialog works on a phone width', '', async (p) => {
  await p.setViewportSize({ width: 360, height: 740 }); await p.locator('[data-search-open]').first().click(); await p.waitForFunction(() => document.querySelector('#search-dialog').open); const input = p.locator('#search-input'); await input.fill('image'); await p.waitForFunction(() => document.querySelector('#search-results a[role=option]'));
  eq(await exp(input), 'true'); const over = await p.evaluate(() => document.documentElement.scrollWidth - window.innerWidth); ok(over <= 1, 'no horizontal overflow ' + over); const b = await input.boundingBox(); ok(b.width > 200 && b.width <= 360, 'input width ' + b.width);
});
await finish('search.json');
