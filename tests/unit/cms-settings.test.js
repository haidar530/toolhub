import { describe, it, expect, beforeEach, vi } from 'vitest';
import { makeEnv, PNG, SITE } from '../helpers/cms-env.js';
import { handleAdminApi } from '../../src/cms/adminApi.js';
import { handleSiteSettings } from '../../src/cms/settings.js';
import { blogResponse } from '../../src/cms/blog.js';
import { blogSitemap } from '../../src/cms/sitemap.js';
import { handlePublicApi } from '../../src/cms/publicApi.js';
import { settingsHash } from '../../src/config/site-settings.js';

const X = { 'X-Requested-With': 'toolhub-admin' };
let t, token, admin;
const j = (r) => r.json();
const mk = (t0, tok) => (method, path, o = {}) => t0.call(handleAdminApi, method, '/api/admin' + path, { token: tok, headers: X, ...o });
beforeEach(async () => { t = await makeEnv(); token = await t.access.sign(); admin = mk(t, token); });

describe('Website settings API', () => {
  it('starts empty and shows defaults, domain and publishing status', async () => {
    const r = await admin('GET', '/settings'); expect(r.status).toBe(200); const s = await j(r);
    expect(s.settings).toEqual({}); expect(s.defaults.name).toBe('ToolHub'); expect(s.domain.runtime).toBe('https://toolhub.test'); expect(s.canPublish).toBe(false); expect(s.published.upToDate).toBe(true); expect(s.settingsUrl).toBe('https://toolhub.test/api/site-settings');
  });
  it('saves valid settings, audits the change and reports them as not yet published', async () => {
    const r = await admin('PUT', '/settings', { body: { settings: { brandName: 'Acme', tagline: 'Hi', contactEmail: 'a@acme.example', social: { twitter: 'https://x.com/acme' } } } }); expect(r.status).toBe(200); const s = await j(r);
    expect(s.settings.brandName).toBe('Acme'); expect(s.published.upToDate).toBe(false); expect(s.updated_by).toBe('owner@example.com');
    expect((await j(await admin('GET', '/settings'))).settings.social.twitter).toBe('https://x.com/acme');
    expect((await j(await admin('GET', '/dashboard'))).audit.some((a) => a.action === 'settings.update')).toBe(true);
  });
  it('reports published when the built hash matches', async () => {
    const settings = { brandName: 'Acme' }; await admin('PUT', '/settings', { body: { settings } });
    const env = t.env; env.ASSETS = { fetch: async () => new Response(JSON.stringify({ ...SITE, settingsHash: settingsHash(settings), builtAt: '2026-12-15T00:00:00Z' })) };
    const { clearSiteDataCache } = await import('../../src/cms/site-data.js'); clearSiteDataCache(); expect((await j(await admin('GET', '/settings'))).published.upToDate).toBe(true);
  });
  it('rejects invalid values with field details and saves nothing', async () => {
    const r = await admin('PUT', '/settings', { body: { settings: { logo: 'javascript:alert(1)', contactEmail: 'nope', social: { facebook: 'http://x.com' } } } }); expect(r.status).toBe(422); const b = await j(r);
    expect(b.details.map((d) => d.field).sort()).toEqual(['contactEmail', 'logo', 'social.facebook']); expect((await j(await admin('GET', '/settings'))).settings).toEqual({});
  });
  it('resets to defaults with an empty object', async () => { await admin('PUT', '/settings', { body: { settings: { brandName: 'Acme' } } }); await admin('PUT', '/settings', { body: { settings: {} } }); expect((await j(await admin('GET', '/settings'))).settings).toEqual({}); });
  it('works with an uploaded logo path from the media library', async () => {
    const fd = new FormData(); fd.append('file', new File([PNG], 'my logo.png', { type: 'image/png' })); const m = await j(await admin('POST', '/media', { form: fd }));
    const r = await admin('PUT', '/settings', { body: { settings: { logo: m.url, favicon: m.url, ogImage: m.url } } }); expect(r.status).toBe(200);
  });
  it('is admin only: no token, wrong user and cross-site requests are refused', async () => {
    expect((await t.call(handleAdminApi, 'GET', '/api/admin/settings', { headers: X })).status).toBe(401);
    expect((await t.call(handleAdminApi, 'PUT', '/api/admin/settings', { token, body: { settings: { brandName: 'Evil' } } })).status).toBe(403); // CSRF header missing
    const other = await t.access.sign({ email: 'intruder@example.com' }); expect((await mk(t, other)('PUT', '/settings', { body: { settings: { brandName: 'Evil' } } })).status).toBe(403);
    expect((await t.call(handleAdminApi, 'POST', '/api/admin/settings/publish', { headers: X })).status).toBe(401);
    expect((await j(await admin('GET', '/settings'))).settings).toEqual({});
  });
  it('API keys cannot reach the settings endpoints', async () => { const r = await t.call(handlePublicApi, 'PUT', '/api/v1/settings', { headers: { Authorization: 'Bearer thk_nope' }, body: { settings: {} } }); expect([401, 404]).toContain(r.status); });
});

describe('Public settings endpoint (read by the build)', () => {
  it('returns saved settings and a hash without authentication', async () => {
    await admin('PUT', '/settings', { body: { settings: { brandName: 'Acme' } } });
    const r = await handleSiteSettings(new Request('https://toolhub.test/api/site-settings'), t.env); const b = await j(r);
    expect(r.status).toBe(200); expect(b.settings).toEqual({ brandName: 'Acme' }); expect(b.hash).toBe(settingsHash({ brandName: 'Acme' })); expect(r.headers.get('X-Robots-Tag')).toContain('noindex');
    expect((await handleSiteSettings(new Request('https://toolhub.test/api/site-settings', { method: 'POST' }), t.env)).status).toBe(405);
  });
  it('returns empty settings when the database or table is missing', async () => {
    expect(await j(await handleSiteSettings(new Request('https://x.test/api/site-settings'), { }))).toMatchObject({ settings: {} });
    const bare = await makeEnv({ schema: false }); expect(await j(await handleSiteSettings(new Request('https://x.test/api/site-settings'), bare.env))).toMatchObject({ settings: {} });
  });
});

describe('Publish to all pages (Cloudflare Pages deploy hook)', () => {
  const HOOK = 'https://api.cloudflare.com/client/v4/pages/webhooks/deploy_hooks/0123abcd-4567-89ef-0123-456789abcdef';
  it('explains how to set it up when no hook is configured', async () => { const r = await admin('POST', '/settings/publish', { body: {} }); expect(r.status).toBe(409); expect((await j(r)).error).toContain('DEPLOY_HOOK_URL'); });
  it('calls only a genuine Cloudflare deploy hook', async () => {
    const f = vi.fn(async () => new Response('{}', { status: 200 })); vi.stubGlobal('fetch', f);
    try {
      t.env.DEPLOY_HOOK_URL = 'https://evil.example/hook'; expect((await admin('POST', '/settings/publish', { body: {} })).status).toBe(409); expect(f).not.toHaveBeenCalled();
      t.env.DEPLOY_HOOK_URL = HOOK; const r = await admin('POST', '/settings/publish', { body: {} }); expect(r.status).toBe(202); expect(f).toHaveBeenCalledWith(HOOK, { method: 'POST' });
      expect((await j(await admin('GET', '/settings'))).canPublish).toBe(true);
      f.mockResolvedValueOnce(new Response('no', { status: 404 })); expect((await admin('POST', '/settings/publish', { body: {} })).status).toBe(502);
      f.mockRejectedValueOnce(new Error('offline')); expect((await admin('POST', '/settings/publish', { body: {} })).status).toBe(502);
    } finally { vi.unstubAllGlobals(); }
  });
});

describe('Primary domain is configurable at runtime', () => {
  it('SITE_URL (or SITE_DOMAIN) controls blog canonical URLs, Open Graph URLs, JSON-LD, the blog sitemap and API links', async () => {
    const N = await makeEnv({ vars: { SITE_URL: 'https://new-brand.example/' } }); const tok = await N.access.sign(); const adm = mk(N, tok);
    const a = await j(await adm('POST', '/articles', { body: { title: 'Domain test article', slug: 'domain-test', content_html: `<p>${'Words about moving a website to a new domain. '.repeat(30)}</p>`, meta_description: 'A sufficiently long description for the domain test article.', seo_title: 'Domain test' } }));
    await adm('POST', `/articles/${a.id}/publish`, { body: {} });
    const html = await (await blogResponse(new Request('https://anything.pages.dev/blog/domain-test/'), N.env)).text();
    expect(html).toContain('<link rel="canonical" href="https://new-brand.example/blog/domain-test/">'); expect(html).toContain('https://new-brand.example/blog/domain-test/'); expect(html).not.toContain('toolhub.test');
    const sm = await (await blogSitemap(new Request('https://anything.pages.dev/sitemap-blog.xml'), N.env)).text(); expect(sm).toContain('<loc>https://new-brand.example/blog/domain-test/</loc>'); expect(sm).not.toContain('toolhub.test');
    expect((await j(await adm('GET', '/settings'))).domain).toMatchObject({ runtime: 'https://new-brand.example', variable: 'SITE_URL' }); expect((await j(await adm('GET', '/settings'))).warnings.join(' ')).toContain('built for https://toolhub.test');
    const D = await makeEnv({ vars: { SITE_DOMAIN: 'other.example' } }); expect((await j(await mk(D, await D.access.sign())('GET', '/status'))).siteUrl).toBe('https://other.example');
    const bad = await makeEnv({ vars: { SITE_URL: 'not a url/with path' } }); expect((await j(await mk(bad, await bad.access.sign())('GET', '/status'))).siteUrl).toBe('https://toolhub.test');
  });
});
