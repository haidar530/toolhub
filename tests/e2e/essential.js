import { init, run, finish, eq, ok } from './harness.js';
import { site } from '../../src/config/site.config.js';
await init();
const EMAIL = 'frazhaidarrajpoot@gmail.com';
const PAGES = ['privacy-policy', 'about', 'contact', 'terms-of-use', 'disclaimer'];
const meta = {};
for (const slug of PAGES) await run(`essential page /${slug}/ metadata, links and no external scripts`, '', async (p, { base }) => {
  await p.goto(`${base}/${slug}/`);
  const m = await p.evaluate(() => ({
    title: document.title, desc: document.querySelector('meta[name=description]')?.content || '', canon: document.querySelector('link[rel=canonical]')?.href || '',
    robots: document.querySelector('meta[name=robots]')?.content || '', scripts: [...document.scripts].map((s) => s.src).filter(Boolean),
    crumbs: [...document.querySelectorAll('nav[aria-label*=readcrumb] a, .breadcrumbs a')].map((a) => a.getAttribute('href')),
    foot: [...document.querySelectorAll('footer a')].map((a) => a.getAttribute('href')), h1: document.querySelectorAll('h1').length,
    draft: !!document.querySelector('.status.warn'), overflow: document.documentElement.scrollWidth > innerWidth,
    links: [...document.querySelectorAll('main a[href^="/"]')].map((a) => a.getAttribute('href')),
  }));
  meta[slug] = m;
  ok(m.title && m.desc.length > 40, 'has title and description'); ok(m.canon.endsWith(`/${slug}/`), `canonical ${m.canon}`); ok(!/noindex/i.test(m.robots), 'indexable');
  eq(m.h1, 1, 'one h1'); ok(m.scripts.every((s) => s.startsWith(base)), 'only same-origin scripts'); ok(m.crumbs.includes('/'), 'breadcrumb home link');
  for (const f of ['/about/', '/contact/', '/privacy-policy/', '/terms-of-use/', '/disclaimer/']) ok(m.foot.includes(f), `footer links ${f}`);
  eq(m.draft, false, 'no draft notice on the published essential pages');
  for (const l of new Set(m.links)) { const r = await p.context().request.get(base + l); ok(r.ok(), `${l} resolves`); }
  await p.setViewportSize({ width: 320, height: 700 }); await p.goto(`${base}/${slug}/`); ok(!(await p.evaluate(() => document.documentElement.scrollWidth > innerWidth)), 'no horizontal overflow at 320px');
});
await run('essential pages have unique titles and descriptions', '', async () => {
  eq(new Set(PAGES.map((s) => meta[s]?.title)).size, 5, 'unique titles'); eq(new Set(PAGES.map((s) => meta[s]?.desc)).size, 5, 'unique descriptions');
});
await run('contact page: copy button, mailto subjects and message templates', '', async (p, { base }) => {
  await p.goto(`${base}/contact/`);
  ok((await p.locator('#contact-email').innerText()).trim() === EMAIL, 'email shown as selectable text');
  await p.getByRole('button', { name: 'Copy email address' }).click();
  await p.waitForFunction(() => /Copied|Could not copy/.test(document.querySelector('[data-copy-status]').textContent), null, { timeout: 5000 }); ok(true);
  const clip = await p.evaluate(() => navigator.clipboard.readText()).catch(() => null); if (clip !== null) eq(clip, EMAIL, 'clipboard holds the email');
  const hrefs = await p.locator('main a[href^="mailto:"]').evaluateAll((as) => as.map((a) => a.getAttribute('href')));
  for (const subj of ['General enquiry', 'Bug report', 'Tool suggestion', 'Feedback', 'Privacy enquiry']) {
    const h = hrefs.find((x) => decodeURIComponent(x).includes(`subject=${site.name}: ${subj}`)); ok(h, `mailto for ${subj}`); ok(h.startsWith(`mailto:${EMAIL}?`), 'correct recipient');
    ok(/body=/.test(h) && /confidential|private/i.test(decodeURIComponent(h)), `${subj} template carries the confidentiality reminder`);
  }
  ok(decodeURIComponent(hrefs.find((x) => /Bug%20report/.test(x))).includes('Browser and version'), 'bug template asks for browser and version');
  eq(await p.locator('form').count(), 0, 'no form');
});
await run('owner identity is consistent and no company is invented', '', async (p, { base }) => {
  for (const slug of PAGES) {
    await p.goto(`${base}/${slug}/`); const t = await p.locator('main').innerText();
    ok(/Fraz Haidar/.test(t), `${slug} names the owner`); ok(/personally owned and operated|personally owned/.test(t), `${slug} says individual owner`);
    ok(!/\b(Ltd|LLC|Pvt|GmbH|registration number|registered office|Co\.|Corp)\b/i.test(t.replace(/not (operated by )?a registered company/gi, '').replace(/Google LLC/g, '')), `${slug} invents no company details`);
  }
  await p.goto(`${base}/terms-of-use/`); ok(/laws of Pakistan/.test(await p.locator('main').innerText()), 'Pakistan governing law kept');
});
await run('legal pages make no claim of professional legal review', '', async (p, { base }) => {
  for (const slug of ['privacy-policy', 'terms-of-use', 'disclaimer']) { await p.goto(`${base}/${slug}/`); const t = await p.locator('main').innerText(); ok(!/(reviewed|approved|vetted|checked) by (a |our )?(qualified )?(lawyer|solicitor|attorney|legal)/i.test(t), `${slug} claims no legal review`); ok(/not legal advice|not professional|do not create any professional/i.test(await p.locator('main').innerText()) || slug !== 'disclaimer', 'disclaimer keeps not-legal-advice wording'); }
});
await run('privacy and disclaimer wording', '', async (p, { base }) => {
  await p.goto(`${base}/privacy-policy/`); const t = await p.locator('main').innerText();
  ok(/speech recognition/i.test(t) && /online voices/i.test(t) && /Cloudflare/.test(t), 'speech exceptions and Cloudflare covered');
  ok(/policies\.google\.com\/privacy/.test(await p.content()) && /cloudflare\.com\/privacypolicy/.test(await p.content()), 'official policy links');
  await p.goto(`${base}/disclaimer/`); const d = await p.locator('main').innerText();
  ok(!/Microsoft Word, PDF/.test(d), 'PDF not listed as a company name'); ok(/image-only|only images/i.test(d) && /text layer/i.test(d), 'scanned PDF wording'); ok(/Sign PDF/.test(d) && /certificate-based/.test(d), 'signature wording');
});
await finish('essential.json');
