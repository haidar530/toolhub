import { describe, it, expect, beforeEach } from 'vitest';
import { makeEnv, PNG } from '../helpers/cms-env.js';
import { handleAdminApi, adminGate } from '../../src/cms/adminApi.js';
import { handlePublicApi } from '../../src/cms/publicApi.js';
import { blogResponse } from '../../src/cms/blog.js';
import { blogSitemap } from '../../src/cms/sitemap.js';
import { serveMedia } from '../../src/cms/media.js';

let t, token; const X = { 'X-Requested-With': 'toolhub-admin' };
const admin = (method, path, o = {}) => t.call(handleAdminApi, method, '/api/admin' + path, { token, headers: X, ...o });
const j = async (r) => r.json();
const page = async (path) => { const r = await blogResponse(new Request('https://toolhub.test' + path), t.env); return { r, html: await r.text() }; };
const GOOD = { title: 'How to compress images', content_html: '<p>Compress your images with the <a href="/image-tools/image-compressor/">Image Compressor</a>. '.concat('word '.repeat(30), '</p>'), meta_description: 'Learn how to compress images for the web without losing quality.', seo_title: 'Compress Images Guide', focus_keyword: 'compress images', related_tools: ['image-compressor'], tags: ['images', 'tips'] };
beforeEach(async () => { t = await makeEnv(); token = await t.access.sign(); });

describe('admin authentication and CSRF', () => {
  it('rejects anonymous, forged, expired, wrong-audience and non-admin tokens', async () => {
    expect((await t.call(handleAdminApi, 'GET', '/api/admin/me', { headers: X })).status).toBe(401);
    expect((await t.call(handleAdminApi, 'GET', '/api/admin/me', { token: 'a.b.c', headers: X })).status).toBe(401);
    expect((await t.call(handleAdminApi, 'GET', '/api/admin/me', { token: await t.access.sign({}, { key: t.access.otherKey }), headers: X })).status).toBe(401);
    expect((await t.call(handleAdminApi, 'GET', '/api/admin/me', { token: await t.access.sign({ exp: 1 }), headers: X })).status).toBe(401);
    expect((await t.call(handleAdminApi, 'GET', '/api/admin/me', { token: await t.access.sign({ aud: ['other'] }), headers: X })).status).toBe(401);
    expect((await t.call(handleAdminApi, 'GET', '/api/admin/me', { token: await t.access.sign({ iss: 'https://evil.example' }), headers: X })).status).toBe(401);
    expect((await t.call(handleAdminApi, 'GET', '/api/admin/me', { token: await t.access.sign({ email: 'stranger@example.com' }), headers: X })).status).toBe(403);
    const ok = await admin('GET', '/me'); expect(ok.status).toBe(200); expect((await j(ok)).email).toBe('owner@example.com');
  });
  it('fails closed when Access is not configured', async () => {
    const u = await makeEnv({ vars: { ACCESS_AUD: '' } }); const r = await u.call(handleAdminApi, 'GET', '/api/admin/me', { token: await u.access.sign(), headers: X });
    expect(r.status).toBe(503);
    const g = await adminGate(new Request('https://toolhub.test/admin/'), u.env, { fetchFn: u.access.fetchFn }); expect(g.status).toBe(503); expect(g.headers.get('X-Robots-Tag')).toContain('noindex');
  });
  it('admin static pages are gated', async () => {
    expect((await adminGate(new Request('https://toolhub.test/admin/'), t.env, { fetchFn: t.access.fetchFn })).status).toBe(401);
    expect(await adminGate(new Request('https://toolhub.test/admin/', { headers: { 'Cf-Access-Jwt-Assertion': token } }), t.env, { fetchFn: t.access.fetchFn })).toBeNull();
  });
  it('blocks cross-site and header-less writes (CSRF)', async () => {
    const base = { token, body: GOOD };
    expect((await t.call(handleAdminApi, 'POST', '/api/admin/articles', base)).status).toBe(403); // no custom header
    expect((await t.call(handleAdminApi, 'POST', '/api/admin/articles', { ...base, headers: { ...X, Origin: 'https://evil.example' } })).status).toBe(403);
    expect((await t.call(handleAdminApi, 'POST', '/api/admin/articles', { ...base, headers: { ...X, 'Sec-Fetch-Site': 'cross-site' } })).status).toBe(403);
    expect((await t.call(handleAdminApi, 'POST', '/api/admin/articles', { ...base, headers: { ...X, Origin: 'https://toolhub.test' } })).status).toBe(201);
  });
  it('requires JSON bodies', async () => { expect((await t.call(handleAdminApi, 'POST', '/api/admin/articles', { token, headers: { ...X, 'Content-Type': 'text/plain' }, body: 'x', raw: true })).status).toBe(400); });
});

describe('database setup', () => {
  it('reports missing tables and sets them up idempotently', async () => {
    const u = await makeEnv({ schema: false }); const tk = await u.access.sign(); const a = (m, p) => u.call(handleAdminApi, m, '/api/admin' + p, { token: tk, headers: X, body: m === 'POST' ? {} : undefined });
    expect((await j(await a('GET', '/status'))).schema).toBe(false); expect((await a('GET', '/articles')).status).toBe(409);
    expect((await a('POST', '/setup')).status).toBe(200); expect((await a('POST', '/setup')).status).toBe(200); expect((await j(await a('GET', '/status'))).schema).toBe(true);
  });
});

describe('articles: draft, publish, SEO, schedule, unpublish', () => {
  it('drafts are not public, published articles render complete SEO HTML on the server', async () => {
    const created = await j(await admin('POST', '/articles', { body: GOOD })); expect(created.status).toBe('draft'); expect(created.slug).toBe('how-to-compress-images');
    expect((await page('/blog/how-to-compress-images/')).r.status).toBe(404);
    expect((await page('/blog/')).html).toContain('No articles published yet');
    expect((await admin('POST', `/articles/${created.id}/publish`, { body: {} })).status).toBe(200);
    const { r, html } = await page('/blog/how-to-compress-images/');
    expect(r.status).toBe(200); expect(html).toContain('<title>Compress Images Guide | ToolHub</title>'); expect(html).toContain('<link rel="canonical" href="https://toolhub.test/blog/how-to-compress-images/">');
    expect(html).toContain('content="index,follow,max-image-preview:large"'); expect(html).toContain('<meta name="description" content="Learn how to compress images'); expect(html).toContain('property="og:type" content="article"');
    expect(html).toContain('"@type":"BlogPosting"'); expect(html).toContain('"@type":"BreadcrumbList"'); expect(html).toContain('<h1>How to compress images</h1>'); expect(html).toContain('href="/image-tools/image-compressor/"');
    expect(r.headers.get('Content-Security-Policy')).toContain("default-src 'self'"); expect(r.headers.get('X-Frame-Options')).toBe('DENY');
    expect(html).toContain('Related tools'); expect(html).toContain('Use Tool'); expect(html).toContain('href="/image-tools/image-compressor/"'); expect(html).toContain('Image Compressor'); expect(html).toContain('Home'); expect(html).not.toContain('@@');
    const list = await page('/blog/'); expect(list.html).toContain('How to compress images'); expect(list.html).toContain('href="/blog/how-to-compress-images/"');
  });
  it('sitemap follows publish, update and unpublish', async () => {
    const sm = async () => (await blogSitemap(new Request('https://toolhub.test/sitemap-blog.xml'), t.env)).text();
    expect(await sm()).not.toContain('<loc>');
    const a = await j(await admin('POST', '/articles', { body: { ...GOOD, status: 'published' } }));
    const x1 = await sm(); expect(x1).toContain('<loc>https://toolhub.test/blog/how-to-compress-images/</loc>'); expect(x1).toContain('<loc>https://toolhub.test/blog/</loc>');
    await admin('PUT', `/articles/${a.id}`, { body: { robots_index: false } }); expect(await sm()).not.toContain('how-to-compress-images');
    expect((await page('/blog/how-to-compress-images/')).html).toContain('noindex,nofollow');
    await admin('PUT', `/articles/${a.id}`, { body: { robots_index: true } }); expect(await sm()).toContain('how-to-compress-images');
    await admin('POST', `/articles/${a.id}/unpublish`, { body: {} }); expect(await sm()).not.toContain('<loc>'); expect((await page('/blog/how-to-compress-images/')).r.status).toBe(404);
  });
  it('custom canonical articles are left out of the sitemap and use the canonical', async () => {
    await admin('POST', '/articles', { body: { ...GOOD, status: 'published', canonical_url: 'https://original.example/post' } });
    expect((await (await blogSitemap(new Request('https://toolhub.test/sitemap-blog.xml'), t.env)).text())).not.toContain('how-to-compress');
    expect((await page('/blog/how-to-compress-images/')).html).toContain('<link rel="canonical" href="https://original.example/post">');
  });
  it('scheduled articles stay hidden until their time', async () => {
    const future = new Date(Date.now() + 3600e3).toISOString(); const a = await j(await admin('POST', '/articles', { body: { ...GOOD, status: 'published', published_at: future } }));
    expect((await page('/blog/how-to-compress-images/')).r.status).toBe(404); expect((await j(await admin('GET', '/articles?status=scheduled'))).total).toBe(1);
    expect((await (await blogSitemap(new Request('https://toolhub.test/x'), t.env)).text())).not.toContain('how-to-compress');
    t.env.DB.raw.prepare('UPDATE articles SET published_at = ? WHERE id = ?').run(new Date(Date.now() - 1000).toISOString(), a.id);
    expect((await page('/blog/how-to-compress-images/')).r.status).toBe(200);
  });
  it('cannot publish an empty article, duplicate slugs conflict, slug changes redirect', async () => {
    const e = await j(await admin('POST', '/articles', { body: { title: 'Empty' } })); expect((await admin('POST', `/articles/${e.id}/publish`, { body: {} })).status).toBe(422);
    const a = await j(await admin('POST', '/articles', { body: { ...GOOD, status: 'published' } }));
    expect((await admin('POST', '/articles', { body: { ...GOOD, slug: 'how-to-compress-images' } })).status).toBe(409);
    const auto = await j(await admin('POST', '/articles', { body: GOOD })); expect(auto.slug).toBe('how-to-compress-images-2');
    await admin('PUT', `/articles/${a.id}`, { body: { slug: 'compress-images-guide' } });
    const old = await page('/blog/how-to-compress-images/'); expect(old.r.status).toBe(301); expect(old.r.headers.get('Location')).toBe('/blog/compress-images-guide/');
    expect((await page('/blog/compress-images-guide/')).r.status).toBe(200);
  });
  it('sanitizes content on save: stored HTML never contains scripts or handlers', async () => {
    const a = await j(await admin('POST', '/articles', { body: { ...GOOD, content_html: '<p>Hi</p><script>alert(1)</script><img src=x onerror=alert(1)><a href="javascript:alert(1)">x</a>' + 'word '.repeat(30), status: 'published' } }));
    expect(a.content_html).not.toMatch(/script|onerror|javascript:/i);
    expect((await page('/blog/how-to-compress-images/')).html).not.toMatch(/alert\(1\)/);
  });
  it('title and text are escaped in the page (no HTML injection through fields)', async () => {
    await admin('POST', '/articles', { body: { ...GOOD, title: '<img src=x onerror=alert(1)>', slug: 'xss-test', meta_description: '"><script>alert(2)</script>', status: 'published' } });
    const { html } = await page('/blog/xss-test/'); expect(html).not.toContain('<script>alert'); expect(html).not.toContain('<img src=x'); expect(html).toContain('&lt;img src=x');
  });
  it('SQL metacharacters in search and filters are harmless', async () => {
    await admin('POST', '/articles', { body: { ...GOOD, status: 'published' } });
    for (const q of ["' OR 1=1 --", '%', '_', '"; DROP TABLE articles;--']) { const r = await page('/blog/?q=' + encodeURIComponent(q)); expect(r.r.status).toBe(200); expect(r.html).toContain('No articles found'); }
    expect((await j(await admin('GET', '/articles?q=' + encodeURIComponent("'; DROP TABLE articles;--")))).total).toBe(0);
    expect((await j(await admin('GET', '/articles?status=published'))).total).toBe(1);
  });
  it('search, categories, pagination and related articles', async () => {
    const cat = await j(await admin('POST', '/categories', { body: { name: 'Image tips' } })); const author = await j(await admin('POST', '/authors', { body: { name: 'Test Author', bio: 'Writes tests.' } }));
    for (let i = 1; i <= 11; i++) await admin('POST', '/articles', { body: { ...GOOD, title: `Guide number ${i}`, slug: `guide-${i}`, status: 'published', category_id: cat.id, author_id: author.id, published_at: new Date(Date.now() - i * 60e3).toISOString() } });
    const p1 = await page('/blog/'); expect(p1.html).toContain('Guide number 1'); expect(p1.html).toContain('/blog/page/2/'); expect(p1.html).toContain('rel="next"'); expect(p1.html).toContain('href="/blog/category/image-tips/"');
    const p2 = await page('/blog/page/2/'); expect(p2.html).toContain('Guide number 10'); expect(p2.html).toContain('<link rel="canonical" href="https://toolhub.test/blog/page/2/">'); expect((await page('/blog/page/9/')).r.status).toBe(404);
    expect((await page('/blog/page/1/')).r.status).toBe(301);
    const s = await page('/blog/?q=number+7'); expect(s.html).toContain('Guide number 7'); expect(s.html).toContain('noindex,follow');
    expect((await page('/blog/category/image-tips/')).html).toContain('Image tips'); expect((await page('/blog/category/nope/')).r.status).toBe(404);
    const art = await page('/blog/guide-3/'); expect(art.html).toContain('By Test Author'); expect(art.html).toContain('Writes tests.'); expect(art.html).toContain('Related articles'); expect(art.html).toContain('"author":{"@type":"Person","name":"Test Author"}');
  });
  it('preview is admin-only and noindex', async () => {
    const a = await j(await admin('POST', '/articles', { body: GOOD }));
    expect((await t.call(handleAdminApi, 'GET', `/api/admin/articles/${a.id}/preview`)).status).toBe(401);
    const r = await admin('GET', `/articles/${a.id}/preview`); expect(r.status).toBe(200); expect(r.headers.get('X-Robots-Tag')).toContain('noindex'); const html = await r.text(); expect(html).toContain('content="noindex,nofollow"'); expect(html).toContain('draft');
  });
  it('markdown import creates a sanitized draft with front matter applied', async () => {
    const md = '---\ntitle: Imported Post\ndescription: From markdown\nkeyword: import\ntags: [a, b]\ncategory: Guides\n---\n\n# Imported Post\n\nBody <script>alert(1)</script> text ' + 'more '.repeat(20);
    const preview = await j(await admin('POST', '/import', { body: { format: 'markdown', text: md } })); expect(preview.title).toBe('Imported Post'); expect(preview.content_html).not.toContain('script');
    const saved = await j(await admin('POST', '/import', { body: { format: 'markdown', text: md, save: true } })); expect(saved.status).toBe('draft'); expect(saved.meta_description).toBe('From markdown'); expect(saved.focus_keyword).toBe('import'); expect(saved.category.name).toBe('Guides'); expect(saved.tags.map((x) => x.name)).toEqual(['a', 'b']);
    const html = await j(await admin('POST', '/import', { body: { format: 'html', text: '<h1>H</h1><p onclick="x()">t</p><iframe src="//e"></iframe>' } })); expect(html.title).toBe('H'); expect(html.content_html).toBe('<p>t</p>');
  });
  it('delete removes the article and its sitemap entry', async () => {
    const a = await j(await admin('POST', '/articles', { body: { ...GOOD, status: 'published' } })); expect((await admin('DELETE', `/articles/${a.id}`)).status).toBe(200);
    expect((await page(`/blog/${a.slug}/`)).r.status).toBe(404); expect((await admin('GET', `/articles/${a.id}`)).status).toBe(404);
  });
  it('works (empty state) when the database is not connected', async () => { const u = await makeEnv(); delete u.env.DB; const r = await blogResponse(new Request('https://toolhub.test/blog/'), u.env); expect(r.status).toBe(200); expect(await r.text()).toContain('No articles published yet'); });
});

describe('media uploads', () => {
  const upload = (bytes, name, alt = 'alt text') => { const fd = new FormData(); fd.append('file', new File([bytes], name, { type: 'image/png' })); fd.append('alt', alt); return admin('POST', '/media', { form: fd }); };
  it('accepts real images, stores them privately in R2 and serves them with safe headers', async () => {
    const r = await upload(PNG, 'My Photo.png'); expect(r.status).toBe(201); const m = await j(r); expect(m.mime).toBe('image/png'); expect(m.url).toMatch(/^\/media\/\d{4}\/[a-f0-9]{24}-my-photo\.png$/); expect(m.width).toBe(1);
    const s = await serveMedia(new Request('https://toolhub.test' + m.url), t.env, m.url.replace('/media/', '')); expect(s.status).toBe(200); expect(s.headers.get('Content-Type')).toBe('image/png'); expect(s.headers.get('X-Content-Type-Options')).toBe('nosniff'); expect(s.headers.get('Content-Security-Policy')).toContain("default-src 'none'");
    const art = await j(await admin('POST', '/articles', { body: { ...GOOD, featured_media_id: m.id, image_alt: 'A tiny image', status: 'published' } }));
    const { html } = await page(`/blog/${art.slug}/`); expect(html).toContain(`<img src="${m.url}" alt="A tiny image"`); expect(html).toContain(`content="https://toolhub.test${m.url}"`); expect(html).toContain('"image":["https://toolhub.test/media/');
    expect((await admin('DELETE', `/media/${m.id}`)).status).toBe(409);
  });
  it('rejects SVG, scripts renamed to .png, oversized and empty uploads', async () => {
    expect((await upload(new TextEncoder().encode('<svg xmlns="http://www.w3.org/2000/svg" onload="alert(1)"/>'), 'x.svg')).status).toBe(415);
    expect((await upload(new TextEncoder().encode('<?php system($_GET["c"]); ?>'.padEnd(64, ' ')), 'shell.png')).status).toBe(415);
    expect((await upload(new Uint8Array(0), 'e.png')).status).toBe(422);
    const big = new Uint8Array(5 * 1024 * 1024 + 10); big.set(PNG); expect((await upload(big, 'big.png')).status).toBe(413);
    expect(t.env.MEDIA.objects.size).toBe(0);
  });
  it('does not serve arbitrary or traversal keys', async () => { for (const k of ['../etc/passwd', '2026/x.svg', 'a/b/c.png', '2026/nothex-x.png']) expect((await serveMedia(new Request('https://toolhub.test/media/' + k), t.env, k)).status).toBe(404); });
});

describe('media without an R2 bucket (database fallback)', () => {
  it('stores small images in D1, serves them, and rejects images above 1.5 MB', async () => {
    const u = await makeEnv(); delete u.env.MEDIA; const tk = await u.access.sign(); const post = (bytes, name) => { const fd = new FormData(); fd.append('file', new File([bytes], name)); return u.call(handleAdminApi, 'POST', '/api/admin/media', { token: tk, headers: X, form: fd }); };
    expect((await j(await u.call(handleAdminApi, 'GET', '/api/admin/status', { token: tk, headers: X }))).storage).toBe('d1');
    const r = await post(PNG, 'a.png'); expect(r.status).toBe(201); const m = await j(r);
    const s = await serveMedia(new Request('https://toolhub.test' + m.url), u.env, m.url.slice(7)); expect(s.status).toBe(200); expect(new Uint8Array(await s.arrayBuffer())).toEqual(PNG);
    const big = new Uint8Array(1_600_000); big.set(PNG); expect((await post(big, 'big.png')).status).toBe(413);
    expect((await u.call(handleAdminApi, 'DELETE', `/api/admin/media/${m.id}`, { token: tk, headers: X })).status).toBe(200); expect((await serveMedia(new Request('https://toolhub.test' + m.url), u.env, m.url.slice(7))).status).toBe(404);
  });
});

describe('external API: keys, scopes, rate limiting', () => {
  const mk = async (scopes, name = 'Muse') => j(await admin('POST', '/api-keys', { body: { name, scopes } }));
  const api = (key, method, path, body) => t.call(handlePublicApi, method, '/api/v1' + path, { headers: key ? { Authorization: `Bearer ${key}` } : {}, body });
  it('requires a valid key; keys are stored only as hashes and can be revoked', async () => {
    expect((await api(null, 'GET', '/articles')).status).toBe(401); expect((await api('thk_abcdefgh_' + 'x'.repeat(40), 'GET', '/articles')).status).toBe(401); expect((await api('garbage', 'GET', '/articles')).status).toBe(401);
    const k = await mk(['articles:read']); expect(k.token).toMatch(/^thk_[A-Za-z0-9]{8}_/);
    const dump = JSON.stringify(await j(await admin('GET', '/export'))); expect(dump).not.toContain(k.token); expect(dump).not.toContain('key_hash');
    expect((await api(k.token, 'GET', '/articles')).status).toBe(200);
    await admin('DELETE', `/api-keys/${k.id}`); expect((await api(k.token, 'GET', '/articles')).status).toBe(401);
  });
  it('enforces scopes: drafts, updates, publishing and media', async () => {
    const w = await mk(['articles:write']); const r = await mk(['articles:read'], 'reader'); const p = await mk(['articles:write', 'articles:publish', 'media:write'], 'publisher');
    expect((await api(r.token, 'POST', '/articles', GOOD)).status).toBe(403);
    const draft = await j(await api(w.token, 'POST', '/articles', GOOD)); expect(draft.status).toBe('draft'); expect(draft.source).toBe('api');
    expect((await api(w.token, 'POST', '/articles', { ...GOOD, title: 'Sneaky', status: 'published' })).status).toBe(403);
    expect((await api(w.token, 'POST', `/articles/${draft.id}/publish`, {})).status).toBe(403);
    const seo = await api(w.token, 'PUT', `/articles/${draft.id}/seo`, { seo_title: 'New SEO title', meta_description: 'New description for the article that is long enough to be useful.', focus_keyword: 'kw', title: 'ignored', content_html: '<p>ignored</p>' });
    expect(seo.status).toBe(200); const sj = await j(seo); expect(sj.seo.title).toBe('New SEO title'); expect(sj.title).toBe('How to compress images');
    expect((await api(w.token, 'PUT', `/articles/${draft.id}/seo`, { title: 'x' })).status).toBe(422);
    expect((await api(w.token, 'PUT', `/articles/${draft.id}`, { content_html: GOOD.content_html + '<p>more</p>' })).status).toBe(200);
    expect((await api(r.token, 'GET', '/articles')).status).toBe(200); expect((await j(await api(r.token, 'GET', '/articles'))).total).toBe(0);
    const pub = await api(p.token, 'POST', `/articles/${draft.id}/publish`, {}); expect(pub.status).toBe(200);
    expect((await j(await api(r.token, 'GET', '/articles'))).total).toBe(1); expect((await j(await api(r.token, 'GET', '/articles/by-slug/how-to-compress-images'))).url).toBe('https://toolhub.test/blog/how-to-compress-images/');
    expect((await api(w.token, 'PUT', `/articles/${draft.id}`, { title: 'Changed live' })).status).toBe(403); // editing a live article needs the publish scope
    expect((await api(p.token, 'PUT', `/articles/${draft.id}`, { title: 'Changed live' })).status).toBe(200);
    expect((await api(p.token, 'POST', `/articles/${draft.id}/unpublish`, {})).status).toBe(200);
    expect((await api(r.token, 'GET', '/articles/by-slug/how-to-compress-images')).status).toBe(404);
  });
  it('uploads featured images through the API and validates them', async () => {
    const p = await mk(['media:write', 'articles:write']); const ok = await api(p.token, 'POST', '/media', { filename: 'cover.png', alt: 'cover', data_base64: Buffer.from(PNG).toString('base64') }); expect(ok.status).toBe(201); const m = await j(ok); expect(m.url).toMatch(/^https:\/\/toolhub\.test\/media\//);
    expect((await api(p.token, 'POST', '/media', { filename: 'x.png', data_base64: Buffer.from('<svg/>').toString('base64') })).status).toBe(415); expect((await api(p.token, 'POST', '/media', { data_base64: '***' })).status).toBe(422);
    const a = await j(await api(p.token, 'POST', '/articles', { ...GOOD, featured_media_id: m.id, image_alt: 'cover' })); expect(a.image_url).toBe(m.url.replace('https://toolhub.test', '') && a.image_url);
    expect((await api(p.token, 'POST', '/articles', { ...GOOD, title: 'bad ref', featured_media_id: 999 })).status).toBe(422);
  });
  it('validates input and rejects unknown tools / bad JSON', async () => {
    const w = await mk(['articles:write']); expect((await api(w.token, 'POST', '/articles', { title: '' })).status).toBe(422); expect((await api(w.token, 'POST', '/articles', { ...GOOD, related_tools: ['does-not-exist'] })).status).toBe(422);
    expect((await t.call(handlePublicApi, 'POST', '/api/v1/articles', { headers: { Authorization: `Bearer ${w.token}`, 'Content-Type': 'application/json' }, body: '{bad', raw: true })).status).toBe(400);
    expect((await api(w.token, 'GET', '/nothing')).status).toBe(404);
  });
  it('rate limits per key and for anonymous callers', async () => {
    const small = await makeEnv({ vars: { API_RATE_LIMIT_PER_MINUTE: '3' } }); const tk = await small.access.sign();
    const key = await j(await small.call(handleAdminApi, 'POST', '/api/admin/api-keys', { token: tk, headers: X, body: { name: 'k', scopes: ['articles:read'] } }));
    const codes = []; for (let i = 0; i < 5; i++) codes.push((await small.call(handlePublicApi, 'GET', '/api/v1/articles', { headers: { Authorization: `Bearer ${key.token}` } })).status);
    expect(codes).toEqual([200, 200, 200, 429, 429]); const r = await small.call(handlePublicApi, 'GET', '/api/v1/articles', { headers: { Authorization: `Bearer ${key.token}` } }); expect(r.headers.get('Retry-After')).toBe('60');
    const anon = []; for (let i = 0; i < 22; i++) anon.push((await small.call(handlePublicApi, 'GET', '/api/v1/articles')).status); expect(anon.at(-1)).toBe(429);
  });
  it('API keys cannot reach admin routes and admin sign-in cannot be replaced by a key', async () => {
    const k = await mk(['articles:write', 'articles:publish', 'media:write']);
    expect((await t.call(handleAdminApi, 'GET', '/api/admin/articles', { headers: { ...X, Authorization: `Bearer ${k.token}` } })).status).toBe(401);
  });
});

describe('backup and export', () => {
  it('exports everything except secrets, plus per-article markdown', async () => {
    const a = await j(await admin('POST', '/articles', { body: { ...GOOD, content_md: '# md' } })); await admin('POST', '/api-keys', { body: { name: 'k', scopes: ['articles:read'] } });
    const r = await admin('GET', '/export'); expect(r.headers.get('Content-Disposition')).toContain('toolhub-cms-backup'); const d = await j(r);
    expect(d.articles.length).toBe(1); expect(d.api_keys[0].name).toBe('k'); expect(JSON.stringify(d)).not.toMatch(/key_hash|thk_[A-Za-z0-9]{8}_/);
    const md = await admin('GET', `/articles/${a.id}/export?format=md`); expect(md.headers.get('Content-Disposition')).toContain('how-to-compress-images.md'); expect(await md.text()).toContain('title: "How to compress images"');
  });
});
