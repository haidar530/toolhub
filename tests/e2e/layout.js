import { init, run, finish, eq, has, ok } from './harness.js';
await init();
const WIDTHS = [320, 375, 390, 414, 768];
for (const theme of ['light', 'dark']) for (const w of WIDTHS) {
  await run(`mobile menu at ${w}px (${theme})`, '', async (p) => {
    await p.setViewportSize({ width: w, height: 700 });
    await p.evaluate((t) => document.documentElement.setAttribute('data-theme', t), theme);
    ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'no horizontal overflow before opening');
    await p.click('[data-menu-toggle]');
    const r = await p.evaluate(() => { const n = document.querySelector('#site-nav'), b = n.getBoundingClientRect(), top = document.elementFromPoint(innerWidth / 2, innerHeight - 40); return { h: b.height, bottom: b.bottom, vh: innerHeight, covered: n.contains(top), exp: document.querySelector('[data-menu-toggle]').getAttribute('aria-expanded'), lock: getComputedStyle(document.body).overflow, bg: getComputedStyle(n).backgroundColor }; });
    ok(r.h >= r.vh - 70, `menu fills the screen below the header (height ${r.h} of ${r.vh})`); ok(r.covered, 'menu is above the hero content'); eq(r.exp, 'true'); eq(r.lock, 'hidden', 'page scroll locked'); ok(!/rgba\(0, 0, 0, 0\)|transparent/.test(r.bg), 'menu has a solid background ' + r.bg);
    // every link is reachable (scroll the menu) and is the element hit at its centre
    const n = await p.locator('#site-nav a').count(); ok(n >= 10, `menu has links (${n})`);
    for (let i = 0; i < n; i++) { const a = p.locator('#site-nav a').nth(i); await a.scrollIntoViewIfNeeded(); const hit = await a.evaluate((el) => { const b = el.getBoundingClientRect(), t = document.elementFromPoint(b.x + b.width / 2, b.y + b.height / 2); return el === t || el.contains(t); }); ok(hit, `link ${i} is clickable: ${await a.innerText()}`); }
    await p.keyboard.press('Escape'); eq(await p.locator('#site-nav.open').count(), 0, 'Escape closes'); eq(await p.evaluate(() => getComputedStyle(document.body).overflow), 'visible', 'scroll unlocked');
    await p.click('[data-menu-toggle]'); await p.click('[data-menu-toggle]'); eq(await p.locator('#site-nav.open').count(), 0, 'toggle closes');
    await p.click('[data-menu-toggle]'); await p.locator('#site-nav a', { hasText: 'All Tools' }).first().click(); await p.waitForURL('**/tools/**'); eq(await p.locator('#site-nav.open').count(), 0, 'closed after navigating');
    ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'no horizontal overflow after navigating');
  });
}
await run('menu closes when the window grows to desktop width', '', async (p) => { await p.setViewportSize({ width: 390, height: 700 }); await p.click('[data-menu-toggle]'); await p.setViewportSize({ width: 1280, height: 800 }); await p.waitForTimeout(200); eq(await p.locator('#site-nav.open').count(), 0); eq(await p.evaluate(() => getComputedStyle(document.body).overflow), 'visible'); });
await run('desktop navigation unchanged and working', '', async (p) => {
  await p.setViewportSize({ width: 1280, height: 800 });
  ok(!(await p.locator('[data-menu-toggle]').isVisible()), 'no hamburger on desktop'); ok(await p.locator('#site-nav').isVisible(), 'nav visible');
  const bar = await p.evaluate(() => document.querySelector('.site-header').getBoundingClientRect().height); ok(bar < 100, 'header height normal ' + bar);
  const btn = p.locator('.dropdown .nav-btn'); await btn.click(); ok(await p.locator('.dropdown-menu').isVisible(), 'dropdown opens'); const first = p.locator('.dropdown-menu a').first(); ok(await first.evaluate((el) => { const b = el.getBoundingClientRect(), t = document.elementFromPoint(b.x + b.width / 2, b.y + b.height / 2); return el.contains(t); }), 'dropdown item on top');
  await p.keyboard.press('Escape'); ok(!(await p.locator('.dropdown-menu').isVisible()), 'dropdown closes');
});
for (const [path, label] of [['/contact/', 'Contact'], ['/privacy-policy/', 'Privacy'], ['/terms-of-use/', 'Terms']]) await run(`${label} page shows the contact email as a mailto link`, '', async (p, { base }) => {
  await p.goto(base + path); const a = p.locator('main a[href="mailto:frazhaidarrajpoot@gmail.com"]').first(); await a.waitFor(); eq((await a.innerText()).trim(), 'frazhaidarrajpoot@gmail.com'); ok(!(await p.content()).includes('contact@example.com'), 'placeholder gone');
});
await finish('layout.json');
