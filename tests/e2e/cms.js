// End-to-end test of the blog CMS in a real browser. The Cloudflare Pages Functions are run in-process (Node) against a real SQL
// database (node:sqlite) and in-memory R2, in front of the real built site (dist/), with the real CSP header applied.
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import { pw, dist, record, results } from './lib.js';
import { makeEnv, PNG } from '../helpers/cms-env.js';
import { handleAuth } from '../../src/cms/passauth.js';
import { handleAdminApi, adminGate } from '../../src/cms/adminApi.js';
import { handlePublicApi } from '../../src/cms/publicApi.js';
import { blogResponse } from '../../src/cms/blog.js';
import { blogSitemap } from '../../src/cms/sitemap.js';
import { serveMedia } from '../../src/cms/media.js';
import { handleSiteSettings } from '../../src/cms/settings.js';
import { serve } from '../../scripts/serve.js';
import { site as brand } from '../../src/config/site.config.js';
const require = createRequire(import.meta.url);
const axeSrc = fs.readFileSync(require.resolve('axe-core/axe.min.js'), 'utf8');
const out = path.resolve(path.dirname(fileURLToPath(import.meta.url)), 'output');
const ok = (c, m) => { if (!c) throw new Error(m || 'assertion failed'); };
const eq = (a, b, m = '') => { if (a !== b) throw new Error(`${m} expected ${JSON.stringify(b)} but got ${JSON.stringify(a)}`); };
const PORT = Number(process.env.CMS_E2E_PORT || 4410);

const T = await makeEnv(); const adminToken = await T.access.sign();
// ASSETS = the built site (so the CMS uses the real page shell with the real header, footer and CSS).
const staticServer = await serve(dist, PORT + 1);
T.env.ASSETS = { fetch: async (req) => { const r = await fetch(`http://localhost:${PORT + 1}${new URL(typeof req === 'string' ? req : req.url).pathname}`); return r; } };
const cspHeader = (fs.readFileSync(path.join(dist, '_headers'), 'utf8').match(/Content-Security-Policy: (.*)/) || [])[1];
const server = http.createServer(async (nreq, nres) => {
  const url = new URL(nreq.url, `http://localhost:${PORT}`); const chunks = []; for await (const c of nreq) chunks.push(c);
  const headers = new Headers(); for (const [k, v] of Object.entries(nreq.headers)) headers.set(k, String(v));
  headers.set('host', url.host);
  const anon = nreq.headers['x-test-anon'] === '1' || url.searchParams.get('anon') === '1';
  if (!anon && (url.pathname.startsWith('/admin') || url.pathname.startsWith('/api/admin'))) headers.set('Cf-Access-Jwt-Assertion', adminToken);
  const body = chunks.length && !['GET', 'HEAD'].includes(nreq.method) ? Buffer.concat(chunks) : undefined;
  const req = new Request(`http://localhost:${PORT}${nreq.url}`, { method: nreq.method, headers, body });
  // Origin must look same-origin to the CSRF check: the browser sends Origin matching the host already.
  const deps = { fetchFn: T.access.fetchFn };
  let res;
  try {
    const env = { ...T.env, SITE_URL: `http://localhost:${PORT}` };
    if (url.pathname.startsWith('/api/auth')) res = await handleAuth(req, env);
    else if (url.pathname.startsWith('/api/admin')) res = await handleAdminApi(req, env, deps);
    else if (url.pathname.startsWith('/api/v1')) res = await handlePublicApi(req, env);
    else if (url.pathname === '/api/site-settings') res = await handleSiteSettings(req, env);
    else if (url.pathname === '/sitemap-blog.xml') res = await blogSitemap(req, env);
    else if (url.pathname.startsWith('/media/')) res = await serveMedia(req, env, url.pathname.slice(7));
    else if (url.pathname.startsWith('/blog')) res = await blogResponse(req, env);
    else if (url.pathname.startsWith('/admin')) { const denied = await adminGate(req, env, deps); res = denied || await fetch(`http://localhost:${PORT + 1}${url.pathname}`); }
    else res = await fetch(`http://localhost:${PORT + 1}${url.pathname}`);
  } catch (e) { res = new Response('server error: ' + e.message, { status: 500 }); }
  const h = Object.fromEntries(res.headers); delete h['content-encoding']; delete h['content-length']; if (cspHeader) h['content-security-policy'] ||= cspHeader;
  nres.writeHead(res.status, h); nres.end(Buffer.from(await res.arrayBuffer()));
});
await new Promise((r) => server.listen(PORT, r));
const base = `http://localhost:${PORT}`;
const browser = await pw.chromium.launch({ args: ['--no-sandbox'] });
async function test(name, fn, { viewport = { width: 1280, height: 900 }, ignoreConsole = null } = {}) {
  const context = await browser.newContext({ viewport, acceptDownloads: true }); const page = await context.newPage(); const errors = [];
  page.on('pageerror', (e) => errors.push('pageerror: ' + e.message)); page.on('console', (m) => { if (m.type() === 'error' && !/status of (415|401|422)/.test(m.text()) && !(ignoreConsole && ignoreConsole.test(m.text()))) errors.push('console: ' + m.text()); });
  page.on('dialog', (d) => d.accept()); // confirm() prompts
  try { await fn(page, context).catch(async (e) => { if (process.env.CMS_DEBUG) console.log('DEBUG PAGE TEXT:', (await page.locator('body').innerText()).slice(0, 2500)); throw e; }); if (errors.length) throw new Error('runtime errors: ' + errors.join(' | ').slice(0, 300)); record('cms: ' + name, true); } catch (e) { record('cms: ' + name, false, String(e.message).split('\n')[0].slice(0, 300)); }
  await context.close();
}
const axe = async (p) => { await p.evaluate(axeSrc); return (await p.evaluate(async () => (await window.axe.run(document, { runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'best-practice'] } })).violations.filter((v) => v.impact === 'serious' || v.impact === 'critical').map((v) => `${v.id}: ${v.nodes[0].target}`))); };

await test('navigation shows Blog, About and Contact on desktop and in the footer', async (p) => {
  await p.goto(base + '/'); const nav = await p.locator('#site-nav > a').allInnerTexts(); for (const l of ['Home', 'All Tools', 'Blog', 'About', 'Contact']) ok(nav.includes(l), `desktop nav has ${l}: ${nav}`);
  const foot = await p.locator('footer a').evaluateAll((as) => as.map((a) => a.getAttribute('href'))); for (const l of ['/blog/', '/about/', '/contact/', '/privacy-policy/', '/terms-of-use/', '/disclaimer/', '/tools/']) ok(foot.includes(l), `footer has ${l}`);
  ok(!(await p.evaluate(() => document.documentElement.scrollWidth > innerWidth)), 'no horizontal overflow at 1280');
  await p.setViewportSize({ width: 1024, height: 800 }); ok(!(await p.evaluate(() => document.documentElement.scrollWidth > innerWidth)), 'no overflow at 1024');
});
await test('navigation on a phone: the same links are in the mobile menu', async (p) => {
  await p.goto(base + '/'); await p.click('[data-menu-toggle]'); const nav = await p.locator('#site-nav a').allInnerTexts(); for (const l of ['Blog', 'About', 'Contact']) ok(nav.some((t) => t.trim() === l), `mobile menu has ${l}`);
  await p.locator('#site-nav a', { hasText: /^Blog$/ }).click(); await p.waitForURL('**/blog/'); ok(await p.locator('h1').innerText() === 'Blog', 'blog page opens');
}, { viewport: { width: 390, height: 800 } });
await test('empty blog shows a professional empty state and is noindex', async (p) => {
  await p.goto(base + '/blog/'); ok((await p.locator('.empty').innerText()).includes('No articles published yet'), 'empty state'); eq(await p.locator('meta[name=robots]').getAttribute('content'), 'noindex,follow'); ok((await p.locator('.breadcrumbs').innerText()).includes('Blog'), 'breadcrumbs');
  eq((await axe(p)).join(), '', 'axe');
});
await test('admin is not reachable without signing in', async (p) => {
  const r = await p.request.get(base + '/admin/', { headers: { 'x-test-anon': '1' } }); eq(r.status(), 401); ok((await r.text()).includes('Sign-in required'));
  const a = await p.request.get(base + '/api/admin/articles', { headers: { 'x-test-anon': '1' } }); eq(a.status(), 401);
  const w = await p.request.post(base + '/api/admin/articles', { headers: { 'x-test-anon': '1', 'X-Requested-With': 'toolhub-admin' }, data: { title: 'x' } }); eq(w.status(), 401);
});
let slug;
await test('admin: write, save, publish an article with the rich text editor', async (p, ctx) => {
  await p.goto(base + '/admin/'); await p.locator('h2', { hasText: 'Manage your website' }).waitFor(); eq(await p.locator('meta[name=robots]').getAttribute('content'), 'noindex,nofollow');
  await p.getByRole('button', { name: 'Set up database' }).waitFor({ timeout: 2000 }).catch(() => {}); // already set up by the test env
  await p.goto(base + '/admin/#/articles/new'); await p.getByLabel('Article title').fill('Compress images for the web');
  eq(await p.getByLabel('URL slug').inputValue(), 'compress-images-for-the-web', 'slug is generated from the title');
  const ed = p.getByLabel('Article content'); await ed.click(); await p.keyboard.type('Use the image compressor to shrink photos before you upload them. ' + 'This sentence adds enough words to the article body. '.repeat(8));
  await p.keyboard.press('Control+A'); await p.getByRole('button', { name: 'Bold' }).click(); await p.keyboard.press('End');
  await p.getByLabel('SEO title').fill('Compress Images for the Web: A Short Guide'); await p.getByLabel('Meta description').fill('Learn how to compress images for faster pages with the free ToolHub image compressor, step by step.'); await p.getByLabel('Focus keyword').fill('compress images');
  await p.getByLabel('Filter tools').fill('compressor'); await p.getByLabel('Image Compressor', { exact: true }).check();
  await p.getByLabel('Tags (comma separated)').fill('images, performance');
  ok((await p.locator('.adm-serp .u').innerText()).endsWith('/blog/compress-images-for-the-web/'), 'search preview shows the URL');
  await p.getByRole('button', { name: 'Save draft' }).click(); await p.waitForURL(/#\/articles\/\d+$/); await p.locator('.adm-badge.draft').waitFor();
  ok((await p.request.get(base + '/blog/compress-images-for-the-web/')).status() === 404, 'draft is not public');
  await p.getByRole('button', { name: 'Publish', exact: true }).click(); await p.locator('.status.ok', { hasText: 'Published' }).waitFor(); slug = await p.getByLabel('URL slug').inputValue();
  const pub = await ctx.newPage(); await pub.goto(`${base}/blog/${slug}/`); eq(await pub.locator('h1').innerText(), 'Compress images for the web');
  eq(await pub.title(), `Compress Images for the Web: A Short Guide | ${brand.name}`); eq(await pub.locator('link[rel=canonical]').getAttribute('href'), `${base}/blog/${slug}/`);
  ok((await pub.locator('.article-body strong').count()) >= 1, 'bold text saved'); ok(await pub.locator('a[href*="image-compressor"]').count() >= 1, 'internal tool link'); ok((await pub.locator('.breadcrumbs').innerText()).includes('Compress images'), 'breadcrumbs');
  const ld = await pub.locator('script[type="application/ld+json"]').allTextContents(); ok(ld.map((x) => JSON.parse(x)['@type']).includes('BlogPosting'), 'structured data parses');
  const html = await (await p.request.get(`${base}/blog/${slug}/`)).text(); ok(html.includes('<h1>Compress images for the web</h1>') && html.includes('name="description"'), 'content and meta are in the server HTML');
  eq((await axe(pub)).join(), '', 'article page axe'); await pub.goto(base + '/blog/'); ok((await pub.locator('.article-card h3').allInnerTexts()).includes('Compress images for the web'), 'listed on the blog');
  ok((await (await p.request.get(base + '/sitemap-blog.xml')).text()).includes(`/blog/${slug}/`), 'sitemap lists it');
  await pub.setViewportSize({ width: 360, height: 800 }); await pub.goto(`${base}/blog/${slug}/`); ok(!(await pub.evaluate(() => document.documentElement.scrollWidth > innerWidth)), 'no overflow at 360px');
  await p.getByRole('button', { name: 'Unpublish' }).click(); await p.locator('.status.ok', { hasText: 'Unpublished' }).waitFor();
  eq((await p.request.get(`${base}/blog/${slug}/`)).status(), 404); ok(!(await (await p.request.get(base + '/sitemap-blog.xml')).text()).includes(slug), 'sitemap drops it');
});
await test('admin: upload an image, set alt text, use it as featured image; invalid files are rejected', async (p) => {
  fs.mkdirSync(out, { recursive: true }); fs.writeFileSync(path.join(out, 'cms-test.png'), PNG); fs.writeFileSync(path.join(out, 'cms-test.svg'), '<svg xmlns="http://www.w3.org/2000/svg"/>');
  await p.goto(base + '/admin/#/media'); await p.getByLabel('Upload image').setInputFiles(path.join(out, 'cms-test.svg')); await p.getByRole('button', { name: 'Upload', exact: true }).click(); await p.locator('.status.err', { hasText: 'Unsupported image' }).waitFor();
  await p.getByLabel('Upload image').setInputFiles(path.join(out, 'cms-test.png')); await p.getByLabel('Alt text for the new image').fill('A one pixel test image'); await p.getByRole('button', { name: 'Upload', exact: true }).click(); await p.locator('.adm-media img').first().waitFor();
  const src = await p.locator('.adm-media img').first().getAttribute('src'); ok(/^\/media\/\d{4}\//.test(src), 'image url'); eq((await p.request.get(base + src)).headers()['content-type'], 'image/png');
  await p.goto(base + '/admin/#/articles/new'); await p.getByLabel('Article title').fill('Image post'); await p.getByRole('button', { name: 'Choose image' }).click(); await p.locator('.adm-media .pick').first().click();
  await p.locator('.adm-og img').waitFor(); eq(await p.getByLabel('Image alt text').inputValue(), 'A one pixel test image', 'alt text carried over from the media library'); ok(await p.locator('.adm-og img').count() === 1, 'social preview shows the image');
});
await test('admin: Markdown import creates a sanitized draft', async (p) => {
  await p.goto(base + '/admin/#/articles'); await p.getByRole('button', { name: /Import Markdown/ }).click();
  await p.getByLabel('Content to import').fill('---\ntitle: Imported guide\ndescription: Imported from Markdown.\n---\n\n# Imported guide\n\nHello <script>window.__x=1</script> world ' + 'filler '.repeat(40));
  await p.getByRole('button', { name: 'Import as draft' }).click(); await p.waitForURL(/#\/articles\/\d+$/); eq(await p.getByLabel('Article title').inputValue(), 'Imported guide');
  ok(!(await p.getByLabel('Article content').innerHTML()).includes('script'), 'script removed');
});
await test('admin: pages pass accessibility checks on desktop and phone', async (p) => {
  for (const hash of ['', 'articles', 'media', 'people', 'api', 'settings', 'articles/new']) { await p.goto(`${base}/admin/#/${hash}`); await p.locator('#admin-root h2').first().waitFor(); const v = await axe(p); eq(v.join(' | '), '', `admin ${hash}`); }
  await p.setViewportSize({ width: 390, height: 800 }); await p.goto(base + '/admin/#/articles/new'); await p.locator('#admin-root h2').first().waitFor(); ok(!(await p.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1)), 'editor has no horizontal overflow on a phone');
});
await test('admin: API keys are shown once and work against the REST API', async (p) => {
  await p.goto(base + '/admin/#/api'); await p.getByLabel('Key name').fill('Muse AI test'); await p.getByRole('button', { name: 'Create key' }).click(); const token = (await p.locator('.adm-token').innerText()).trim(); ok(/^thk_/.test(token), 'token shown');
  const r = await p.request.get(base + '/api/v1/articles', { headers: { Authorization: `Bearer ${token}` } }); eq(r.status(), 200);
  const d = await p.request.post(base + '/api/v1/articles', { headers: { Authorization: `Bearer ${token}` }, data: { title: 'API draft', content_html: '<p>' + 'word '.repeat(30) + '</p>' } }); eq(d.status(), 201); eq((await d.json()).status, 'draft');
  await p.getByRole('button', { name: 'Revoke' }).click(); await p.waitForTimeout(400); eq((await p.request.get(base + '/api/v1/articles', { headers: { Authorization: `Bearer ${token}` } })).status(), 401);
});
await test('admin: backup download, validation, preview, restore and overwrite confirmation', async (p) => {
  const H = { 'X-Requested-With': 'toolhub-admin' }; const list = async () => (await (await p.request.get(base + '/api/admin/articles?perPage=100', { headers: H })).json()).items;
  const before = await list(); ok(before.length >= 2, 'there is content to back up');
  await p.goto(base + '/admin/#/settings'); await p.getByText('Image files are NOT inside the JSON file').waitFor();
  const [dl] = await Promise.all([p.waitForEvent('download'), p.getByRole('link', { name: 'Download full backup (JSON)' }).click()]);
  const file = path.join(out, 'cms-backup.json'); await dl.saveAs(file); const dump = JSON.parse(fs.readFileSync(file, 'utf8')); eq(dump.format, 'toolhub-cms-backup'); eq(dump.media_files_included, false);
  // invalid files are rejected before anything is written
  fs.writeFileSync(path.join(out, 'cms-bad.json'), '{ not json'); await p.getByLabel('Backup file to restore').setInputFiles(path.join(out, 'cms-bad.json')); await p.locator('.status.err', { hasText: 'not valid JSON' }).waitFor();
  fs.writeFileSync(path.join(out, 'cms-wrong.json'), JSON.stringify({ format: 'other' })); await p.getByLabel('Backup file to restore').setInputFiles(path.join(out, 'cms-wrong.json')); await p.locator('.status.err', { hasText: 'cannot be restored' }).waitFor();
  eq((await list()).length, before.length, 'invalid files change nothing');
  // simulate a lost article, then restore from the file
  const victim = before.find((a) => a.status === 'draft') || before[0]; await p.request.delete(base + `/api/admin/articles/${victim.id}`, { headers: H }); eq((await list()).length, before.length - 1);
  await p.getByLabel('Backup file to restore').setInputFiles(file); await p.getByRole('heading', { name: 'Preview: nothing has been changed yet' }).waitFor();
  ok((await p.locator('.adm-table', { hasText: victim.slug }).first().innerText()).includes('New'), 'preview marks the missing article as new'); eq((await list()).length, before.length - 1, 'preview writes nothing');
  ok((await axe(p)).length === 0, 'preview has no serious axe violations');
  await p.getByRole('button', { name: 'Restore now' }).click(); await p.locator('.status.ok', { hasText: 'Restore finished' }).waitFor();
  eq((await list()).length, before.length, 'article restored without duplicates'); ok((await list()).some((a) => a.slug === victim.slug));
  await p.getByRole('link', { name: 'Download it now' }).waitFor();
  // a changed article needs explicit confirmation to be overwritten
  const keep = (await list())[0]; await p.request.put(base + `/api/admin/articles/${keep.id}`, { headers: H, data: { title: 'Edited after the backup' } });
  await p.getByLabel('Backup file to restore').setInputFiles(file); await p.getByRole('heading', { name: 'Preview: nothing has been changed yet' }).waitFor();
  await p.getByRole('radio', { name: /Replace existing items/ }).check(); ok(await p.getByRole('button', { name: 'Restore now' }).isDisabled(), 'restore is blocked until the overwrite is confirmed');
  await p.getByRole('checkbox', { name: /I understand/ }).check(); await p.getByRole('button', { name: 'Restore now' }).click(); await p.locator('.status.ok', { hasText: 'Restore finished' }).waitFor();
  eq((await list()).find((a) => a.id === keep.id).title, keep.title, 'overwrite restored the backed-up title'); eq((await list()).length, before.length);
});
await test('admin: backup and restore are not available to anonymous visitors', async (p) => {
  for (const [m, u] of [['get', '/api/admin/export'], ['get', '/api/admin/backups'], ['post', '/api/admin/restore'], ['post', '/api/admin/restore/preview']]) { const r = await p.request[m](base + u + '?anon=1', { headers: { 'X-Requested-With': 'toolhub-admin', 'X-Test-Anon': '1' }, data: m === 'post' ? {} : undefined }); eq(r.status(), 401, `${m} ${u}`); }
});
await test('admin: Website settings — brand, logo upload, SEO defaults, social links, validation and publishing status', async (p) => {
  const H = { 'X-Requested-With': 'toolhub-admin' };
  await p.goto(base + '/admin/#/website'); await p.getByRole('heading', { name: 'Website settings' }).waitFor();
  ok(await p.getByRole('link', { name: 'Website settings' }).first().isVisible(), 'nav link');
  ok(await p.getByRole('button', { name: 'Publish to all pages' }).isDisabled(), 'publish needs the deploy hook secret'); ok((await p.locator('.adm-panel').first().innerText()).includes('DEPLOY_HOOK_URL'), 'explains the deploy hook');
  ok((await p.locator('main, #admin-root').first().innerText()).includes(`Domain used for canonical URLs, sitemaps and structured data: ${base}`), 'shows the primary domain from the environment variable');
  await p.getByLabel('Brand name').fill('Acme Utilities'); await p.getByLabel('Tagline').fill('Handy tools'); await p.getByLabel('Contact email').fill('not-an-email');
  await p.getByLabel('Default SEO title').fill('Acme Utilities – Free Online Tools'); await p.getByLabel('Default meta description').fill('Acme Utilities offers free online tools.'); await p.getByLabel('Twitter', { exact: false }).first().fill('https://x.com/acme');
  await p.getByRole('button', { name: 'Save settings' }).click(); await p.locator('.status.err', { hasText: 'Contact email is not a valid email address' }).waitFor();
  eq((await (await p.request.get(base + '/api/admin/settings', { headers: H })).json()).settings.brandName, undefined, 'nothing saved while invalid');
  await p.getByLabel('Contact email').fill('hello@acme.example');
  await p.getByLabel('Upload logo').setInputFiles({ name: 'logo.png', mimeType: 'image/png', buffer: Buffer.from(PNG) }); await p.getByRole('button', { name: 'Upload image' }).first().click(); await p.locator('.status.ok', { hasText: 'Uploaded' }).first().waitFor();
  const logoPath = await p.getByLabel('Logo (path or https address)').inputValue(); ok(/^\/media\/\d{4}\/[a-f0-9]{24}-logo\.png$/.test(logoPath), 'logo path from upload ' + logoPath);
  await p.getByRole('button', { name: 'Save settings' }).click(); await p.locator('.status.ok', { hasText: 'Settings saved' }).waitFor();
  ok((await p.locator('.status.warn', { hasText: 'not on the live pages yet' }).count()) === 1, 'unpublished changes are flagged'); ok((await p.locator('.status.warn', { hasText: 'social sharing image' }).count()) === 1, 'warns about the missing sharing image');
  const saved = (await (await p.request.get(base + '/api/admin/settings', { headers: H })).json()).settings; eq(saved.brandName, 'Acme Utilities'); eq(saved.logo, logoPath); eq(saved.social.twitter, 'https://x.com/acme'); eq(saved.contactEmail, 'hello@acme.example');
  await p.reload(); await p.getByRole('heading', { name: 'Website settings' }).waitFor(); eq(await p.getByLabel('Brand name').inputValue(), 'Acme Utilities', 'values persist after reload'); eq(await p.getByLabel('Logo (path or https address)').inputValue(), logoPath);
  ok((await axe(p)).length === 0, 'website settings page has no serious axe violations');
  // the public endpoint the build reads shows the same values, without signing in
  const pub = await (await p.request.get(base + '/api/site-settings')).json(); eq(pub.settings.brandName, 'Acme Utilities');
  await p.getByRole('button', { name: 'Reset to built-in defaults' }).click(); await p.locator('.status.ok', { hasText: 'Settings reset to the built-in defaults' }).waitFor(); eq(await p.getByLabel('Brand name').inputValue(), '');
});
await test('admin: website settings are not available to anonymous visitors', async (p) => {
  const H = { 'X-Requested-With': 'toolhub-admin' };
  for (const [m, u] of [['get', '/api/admin/settings'], ['put', '/api/admin/settings'], ['post', '/api/admin/settings/publish']]) { const r = await p.request[m](base + u + '?anon=1', { headers: H, data: m === 'get' ? undefined : { settings: { brandName: 'Evil' } } }); eq(r.status(), 401, `${m} ${u}`); }
  eq((await (await p.request.get(base + '/api/admin/settings', { headers: H })).json()).settings.brandName, undefined, 'unchanged');
});

// ---------------------------------------------------------------- logo, image uploads in Website settings, error messages, image fitting
const wideImage = async (p, w = 1600, h = 400) => Buffer.from(await p.evaluate(([w, h]) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'); const g = x.createLinearGradient(0, 0, w, 0); g.addColorStop(0, '#2563eb'); g.addColorStop(1, '#7c3aed'); x.fillStyle = g; x.fillRect(0, 0, w, h); x.fillStyle = '#fff'; x.font = 'bold 120px sans-serif'; x.fillText('WIDE BANNER', 40, 240); x.fillRect(0, 0, 20, h); x.fillRect(w - 20, 0, 20, h); return c.toDataURL('image/png').split(',')[1]; }, [w, h]), 'base64');
for (const [label, vp] of [['desktop', { width: 1280, height: 800 }], ['phone', { width: 360, height: 740 }]]) {
  await test(`public pages (${label}): the ToolHubs24 logo is shown once, readable, correctly sized and without overflow`, async (p) => {
    await p.goto(base + '/'); await p.waitForLoadState('load');
    const info = await p.evaluate(() => { const h = document.querySelector('header .brand'); const i = h.querySelector('img'); const r = i.getBoundingClientRect(); const f = document.querySelector('footer .brand'); const fi = f.querySelector('img'); return { alt: i.alt, loaded: i.complete && i.naturalWidth > 0, w: r.width, h: r.height, text: h.textContent.trim(), fText: f.textContent.trim(), fLoaded: fi.complete && fi.naturalWidth > 0, fh: fi.getBoundingClientRect().height, src: i.currentSrc, overflow: document.documentElement.scrollWidth > innerWidth, label: h.getAttribute('aria-label') }; });
    eq(info.alt, 'ToolHubs24'); ok(info.loaded && info.fLoaded, 'logo files load'); eq(info.text, '', 'brand name is not repeated as text beside the logo'); eq(info.fText, '', 'same in the footer'); ok(!info.overflow, 'no horizontal overflow'); eq(info.label, 'ToolHubs24 home');
    if (vp.width > 380) { ok(info.h >= 40 && info.h <= 56, 'logo height ' + info.h); ok(info.w >= 130 && info.w < vp.width / 2, 'logo width ' + info.w); ok(/toolhubs24-logo-600\.png$/.test(info.src), 'full logo ' + info.src); }
    else { ok(/toolhubs24-icon-64\.png$/.test(info.src), 'icon-only logo on very small screens ' + info.src); }
    ok(await p.locator('link[rel=icon][href="/favicon.png"]').count() === 1 && await p.locator('link[rel=icon][href="/favicon.ico"]').count() === 1, 'favicon links');
    for (const f of ['/favicon.png', '/favicon.ico', '/images/brand/toolhubs24-logo.png', '/images/brand/toolhubs24-icon-512.png', '/images/apple-touch-icon.png']) eq((await p.request.get(base + f)).status(), 200, f);
    await p.evaluate(() => document.documentElement.setAttribute('data-theme', 'dark')); eq(await p.evaluate(() => getComputedStyle(document.querySelector('header .brand')).backgroundColor), 'rgb(255, 255, 255)', 'logo sits on a light chip in dark mode');
  }, { viewport: vp });
}
await test('admin: Website settings image uploads — type and size checks, preview, auto-filled address for logo, favicon and sharing image', async (p) => {
  await p.goto(base + '/admin/#/website'); await p.getByRole('heading', { name: 'Website settings' }).waitFor();
  const png = Buffer.from(PNG);
  await p.getByLabel('Upload logo').setInputFiles({ name: 'notes.txt', mimeType: 'text/plain', buffer: Buffer.from('hello') }); await p.locator('.status.err', { hasText: 'Unsupported image type' }).first().waitFor();
  await p.getByLabel('Upload favicon').setInputFiles({ name: 'huge.png', mimeType: 'image/png', buffer: Buffer.alloc(6 * 1024 * 1024, 1) }); await p.locator('.status.err', { hasText: 'maximum is 5.0 MB' }).first().waitFor();
  await p.getByLabel('Upload default social sharing image').setInputFiles({ name: 'anim.gif', mimeType: 'image/gif', buffer: Buffer.from('GIF89a') }); await p.locator('.status.err', { hasText: 'Unsupported image type' }).nth(1).waitFor();
  await p.getByRole('button', { name: 'Upload image' }).first().click(); await p.locator('.status.err', { hasText: 'Choose an image file first' }).first().waitFor();
  for (const [lab, field, name] of [['Upload logo', 'Logo (path or https address)', 'logo-new.png'], ['Upload favicon', 'Favicon (path or https address)', 'fav.png'], ['Upload default social sharing image', 'Default social sharing image (path or https address)', 'share.png']]) {
    await p.getByLabel(lab).setInputFiles({ name, mimeType: 'image/png', buffer: png }); const box = p.getByLabel(field).locator('xpath=ancestor::div[contains(@class,"field")]');
    await box.getByRole('button', { name: 'Upload image' }).click(); await box.locator('.status.ok', { hasText: 'was filled in above' }).waitFor();
    const v = await p.getByLabel(field).inputValue(); ok(/^\/media\/\d{4}\/[a-f0-9]{24}-.*\.png$/.test(v), `${field}: ${v}`);
    await box.locator('img.adm-preview').waitFor({ state: 'visible' }); ok(await box.locator('img.adm-preview').evaluate((i) => i.complete && i.naturalWidth > 0), 'preview loads for ' + field);
  }
  await p.getByRole('button', { name: 'Save settings' }).click(); await p.locator('.status.ok', { hasText: 'Settings saved' }).waitFor();
  const saved = (await (await p.request.get(base + '/api/admin/settings', { headers: { 'X-Requested-With': 'toolhub-admin' } })).json()).settings; ok(saved.logo && saved.favicon && saved.ogImage, 'all three images saved'); ok(!saved.logoHasName, 'logo option off by default');
  await p.getByLabel('My logo already includes the name').check(); await p.getByRole('button', { name: 'Save settings' }).click(); await p.locator('.status.ok', { hasText: 'Settings saved' }).waitFor();
  eq((await (await p.request.get(base + '/api/site-settings')).json()).settings.logoHasName, true);
  await p.getByRole('button', { name: 'Reset to built-in defaults' }).click(); await p.locator('.status.ok', { hasText: 'Settings reset' }).waitFor();
});
await test('admin: network and redirect problems give a clear, safe message instead of "Failed to fetch"', async (p) => {
  await p.goto(base + '/admin/#/website'); await p.getByRole('heading', { name: 'Website settings' }).waitFor();
  let puts = 0; await p.route('**/api/admin/settings', (r) => { if (r.request().method() === 'PUT') { puts++; return r.abort('failed'); } return r.continue(); });
  await p.getByLabel('Brand name').fill('Net Test'); await p.getByRole('button', { name: 'Save settings' }).click();
  const e1 = p.locator('.status.err'); await e1.first().waitFor(); const t1 = await e1.first().innerText(); ok(/could not be completed/.test(t1) && /Nothing was changed/.test(t1), 'network message: ' + t1); ok(!/Failed to fetch/i.test(t1), 'no raw browser message'); ok(!/secret|token|password|credential/i.test(t1.replace(/Cloudflare rule/, '')), 'no sensitive wording'); eq(puts, 2, 'saving is retried once');
  await p.unroute('**/api/admin/settings');
  await p.route('**/api/admin/settings', (r) => (r.request().method() === 'PUT' ? r.fulfill({ status: 302, headers: { Location: 'https://example.org/api/admin/settings' }, body: '' }) : r.continue()));
  await p.getByRole('button', { name: 'Save settings' }).click(); await p.locator('.status.err', { hasText: 'redirected this request' }).waitFor();
  await p.unroute('**/api/admin/settings');
  await p.route('**/api/admin/settings', (r) => (r.request().method() === 'PUT' ? r.fulfill({ status: 500, contentType: 'text/html', body: '<h1>Internal</h1><pre>stack trace /srv/secret.js</pre>' }) : r.continue()));
  await p.getByRole('button', { name: 'Save settings' }).click(); const e3 = p.locator('.status.err', { hasText: 'server had a problem' }); await e3.waitFor(); ok(!/stack trace|secret\.js/.test(await e3.innerText()), 'server details are not shown');
  await p.unroute('**/api/admin/settings');
  await p.getByRole('button', { name: 'Save settings' }).click(); await p.locator('.status.ok', { hasText: 'Settings saved' }).waitFor(); ok(await p.locator('.status.warn', { hasText: 'Saving…' }).count() === 0, 'loading note is replaced');
  await p.getByRole('button', { name: 'Reset to built-in defaults' }).click(); await p.locator('.status.ok', { hasText: 'Settings reset' }).waitFor();
}, { ignoreConsole: /ERR_FAILED|status of 500/ });
await test('blog and media library: wide images are fully visible (no cropping), keep their proportions and never overflow', async (p) => {
  const H = { 'X-Requested-With': 'toolhub-admin' }; await p.goto(base + '/'); const buf = await wideImage(p);
  const up = await p.request.post(base + '/api/admin/media', { headers: H, multipart: { file: { name: 'wide-banner.png', mimeType: 'image/png', buffer: buf }, alt: 'A wide banner' } }); eq(up.status(), 201); const media = await up.json();
  const mk = async (title) => { const r = await p.request.post(base + '/api/admin/articles', { headers: H, data: { title, content_html: '<p>' + 'Wide image article body text. '.repeat(30) + '</p>', featured_media_id: media.id, image_alt: 'A wide banner', related_tools: ['image-compressor'] } }); eq(r.status(), 201, 'create ' + (await r.text()).slice(0, 200)); const a = await r.json(); eq((await p.request.post(`${base}/api/admin/articles/${a.id}/publish`, { headers: H, data: {} })).status(), 200); return a; };
  const a1 = await mk('Wide image article one'); await mk('Wide image article two'); await mk('Wide image article three');
  for (const vp of [{ width: 1280, height: 900 }, { width: 820, height: 900 }, { width: 360, height: 800 }]) {
    await p.setViewportSize(vp); await p.goto(base + '/blog/'); await p.locator('.article-card .thumb img').first().waitFor();
    const m = await p.evaluate(() => [...document.querySelectorAll('.article-card .thumb img')].map((i) => { const c = getComputedStyle(i); const t = i.parentElement.getBoundingClientRect(); const r = i.getBoundingClientRect(); return { fit: c.objectFit, loaded: i.complete && i.naturalWidth > 0, tw: t.width, th: t.height, w: r.width, h: r.height, nat: i.naturalWidth / i.naturalHeight }; }));
    ok(m.length >= 3, 'cards rendered'); for (const x of m) { eq(x.fit, 'contain', 'object-fit at ' + vp.width); ok(x.loaded, 'image loads'); ok(x.w <= x.tw + 1 && x.h <= x.th + 1, `image stays inside its box at ${vp.width}`); }
    ok(!(await p.evaluate(() => document.documentElement.scrollWidth > innerWidth)), 'no horizontal overflow on the blog list at ' + vp.width);
    await p.goto(`${base}/blog/${a1.slug}/`); const hero = await p.locator('.article-hero img').evaluate((i) => { const r = i.getBoundingClientRect(); return { ratio: r.width / r.height, nat: i.naturalWidth / i.naturalHeight, over: document.documentElement.scrollWidth > innerWidth }; });
    ok(Math.abs(hero.ratio - hero.nat) < 0.1, `hero keeps its proportions ${hero.ratio} vs ${hero.nat}`); ok(!hero.over, 'no overflow on the article at ' + vp.width);
    // related tool cards: icon, name, description, Use Tool button and the right link
    const card = p.locator('.related-tools a.tool-card').first(); await card.waitFor(); ok(await card.locator('.ico-badge svg').count() === 1, 'tool icon'); eq(await card.locator('h3').innerText(), 'Image Compressor'); ok((await card.locator('p').innerText()).length > 10, 'description'); ok((await card.innerText()).includes('Use Tool'), 'button text');
    ok(/image-compressor/.test(await card.getAttribute('href')), 'tool link'); eq((await p.request.get(base + (await card.getAttribute('href')))).status(), 200, 'tool link resolves');
  }
  await p.setViewportSize({ width: 1280, height: 900 }); await p.goto(base + '/admin/#/media'); await p.locator('.adm-media img').first().waitFor();
  const fit = await p.locator('.adm-media img').first().evaluate((i) => getComputedStyle(i).objectFit); eq(fit, 'contain', 'media library thumbnails');
  const pv = await p.request.get(`${base}/api/admin/articles/${a1.id}/preview`, { headers: H }); const html = await pv.text(); ok(html.includes('Related tools') && html.includes('Use Tool') && html.includes('tool-card'), 'draft preview shows the related tool cards');
});
await browser.close(); server.close(); staticServer.close();
const failed = results.filter((r) => r.name.startsWith('cms:') && !r.ok); console.log(`\n${results.length - failed.length}/${results.length} passed`);
fs.mkdirSync(out, { recursive: true }); fs.writeFileSync(path.join(out, 'cms.json'), JSON.stringify(results, null, 1)); process.exit(failed.length ? 1 : 0);
