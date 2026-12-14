// Builds the whole website (all pages, all published tools) with a different domain and different dashboard settings, then scans every generated file.
// This is the proof behind the documented workflow: change variables / Website Settings in the dashboard → rebuild → everything reflects the new brand and domain.
import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import http from 'node:http';
import { spawn } from 'node:child_process';
import { publishedTools } from '../../src/config/tools.registry.js';
import { site as defaultSite } from '../../src/config/site.config.js';

const root = path.resolve(import.meta.dirname, '../..');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'rebrand-'));
const NEW = 'https://new-brand.example', OLD_HOST = new URL(defaultSite.domain).hostname; // the built-in domain must not survive a rebuild for another domain
const SETTINGS = { brandName: 'Acme Utilities', tagline: 'Handy tools for everyone', contactEmail: 'hello@acme.example', seoTitle: 'Acme Utilities – Free Online Tools', metaDescription: 'Acme Utilities offers free online tools for images, PDFs and text.', logo: '/media/2026/aaaaaaaaaaaaaaaaaaaaaaaa-logo.png', favicon: '/media/2026/bbbbbbbbbbbbbbbbbbbbbbbb-fav.png', ogImage: '/media/2026/cccccccccccccccccccccccc-og.png', social: { twitter: 'https://x.com/acme', facebook: 'https://facebook.com/acme' } };
const run = (env, dist) => new Promise((resolve) => {
  const p = spawn(process.execPath, ['scripts/build.js'], { cwd: root, env: { ...process.env, SITE_DOMAIN: '', SETTINGS_URL: '', SETTINGS_FILE: '', DIST_DIR: dist, ...env } }); let out = '';
  p.stdout.on('data', (d) => (out += d)); p.stderr.on('data', (d) => (out += d)); p.on('close', (code) => resolve({ code, out }));
});
const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]));
const read = (dist, f) => fs.readFileSync(path.join(dist, f), 'utf8');
const attr = (html, re) => (html.match(re) || [])[1];

describe('rebrand and domain change across the whole website', () => {
  const dist = path.join(tmp, 'dist-new'); let res, htmlFiles;
  beforeAll(async () => {
    const f = path.join(tmp, 's.json'); fs.writeFileSync(f, JSON.stringify({ settings: SETTINGS }));
    res = await run({ SITE_DOMAIN: 'New-Brand.example', SETTINGS_FILE: f }, dist); htmlFiles = fs.existsSync(dist) ? walk(dist).filter((x) => x.endsWith('.html') && !x.includes('/_cms/')) : [];
  }, 120000);
  afterAll(() => fs.rmSync(tmp, { recursive: true, force: true }));

  it('builds successfully with the settings applied', () => { expect(res.code, res.out).toBe(0); expect(res.out).toContain('Applying dashboard settings'); expect(htmlFiles.length).toBeGreaterThanOrEqual(124); });
  it('no page, sitemap, robots file or data file mentions the old domain or the old brand', () => {
    const bad = [];
    for (const f of walk(dist).filter((x) => /\.(html|xml|txt|json)$/.test(x))) { const t = fs.readFileSync(f, 'utf8'); if (t.includes(OLD_HOST)) bad.push(`${path.relative(dist, f)}: old domain`); if (/ToolHub/.test(t)) bad.push(`${path.relative(dist, f)}: old brand`); }
    expect(bad).toEqual([]);
  });
  it('every page has canonical, og:url and twitter/og images on the new domain and the new brand name', () => {
    const problems = [];
    for (const f of htmlFiles) {
      const h = fs.readFileSync(f, 'utf8'), rel = path.relative(dist, f); if (rel === '404.html' || rel === 'admin/index.html') continue;
      const canon = attr(h, /<link rel="canonical" href="([^"]+)"/), ogUrl = attr(h, /<meta property="og:url" content="([^"]+)"/), img = attr(h, /<meta property="og:image" content="([^"]+)"/), site = attr(h, /<meta property="og:site_name" content="([^"]+)"/);
      if (!canon?.startsWith(NEW + '/')) problems.push(`${rel}: canonical ${canon}`); if (ogUrl !== canon) problems.push(`${rel}: og:url ${ogUrl}`); if (!img?.startsWith(NEW + '/')) problems.push(`${rel}: og:image ${img}`); if (site !== 'Acme Utilities') problems.push(`${rel}: site_name ${site}`);
      if (!h.includes('<span>Acme Utilities</span>')) problems.push(`${rel}: header/footer brand`);
      for (const m of h.matchAll(/<script type="application\/ld\+json">(.*?)<\/script>/gs)) for (const u of m[1].matchAll(/"(?:url|item|@id|logo)":"(https?:[^"]+)"/g)) if (!u[1].startsWith(NEW + '/') && !u[1].startsWith('https://schema.org')) problems.push(`${rel}: JSON-LD ${u[1]}`);
    }
    expect(problems).toEqual([]);
  });
  it('all 108 published tool pages carry the new brand, domain, logo and sharing image', () => {
    const tools = publishedTools().map((t) => path.join(dist, t.url, 'index.html')); expect(tools.length).toBe(108);
    for (const f of tools) { const h = fs.readFileSync(f, 'utf8'); expect(h, f).toContain('Acme Utilities'); expect(h, f).toContain('<img src="/media/2026/aaaaaaaaaaaaaaaaaaaaaaaa-logo.png"'); expect(h, f).toContain(`<meta property="og:image" content="${NEW}/media/2026/cccccccccccccccccccccccc-og.png">`) }
  });
  it('home page uses the default SEO title and description, favicon, logo, contact email and social links', () => {
    const h = read(dist, 'index.html');
    expect(attr(h, /<title>([^<]*)<\/title>/)).toBe('Acme Utilities – Free Online Tools'); expect(attr(h, /<meta name="description" content="([^"]*)"/)).toBe(SETTINGS.metaDescription);
    expect(h).toContain('<link rel="icon" href="/media/2026/bbbbbbbbbbbbbbbbbbbbbbbb-fav.png" type="image/png">'); expect(h).toContain('href="https://x.com/acme"'); expect(h).toContain('href="https://facebook.com/acme"'); expect(h).not.toContain('pinterest.com');
    expect(h).toContain('"sameAs":["https://x.com/acme","https://facebook.com/acme"]'); expect(h).toContain('"email":"hello@acme.example"'); expect(h).toContain('"name":"Acme Utilities"');
    expect(read(dist, 'about/index.html')).toContain('hello@acme.example'); expect(read(dist, 'privacy-policy/index.html')).toContain('Acme Utilities'); expect(read(dist, 'privacy-policy/index.html')).not.toContain('frazhaidarrajpoot');
  });
  it('sitemap.xml and robots.txt use the new domain for every URL', () => {
    const sm = read(dist, 'sitemap.xml'), locs = [...sm.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]); expect(locs.length).toBeGreaterThanOrEqual(120); expect(locs.every((l) => l.startsWith(NEW + '/'))).toBe(true);
    const r = read(dist, 'robots.txt'); expect(r).toContain(`Sitemap: ${NEW}/sitemap.xml`); expect(r).toContain(`Sitemap: ${NEW}/sitemap-blog.xml`);
  });
  it('the server-side blog shell and site data reflect the settings and record what was published', () => {
    const j = JSON.parse(read(dist, '_cms/site.json')); expect(j.domain).toBe(NEW); expect(j.name).toBe('Acme Utilities'); expect(j.logo).toBe(SETTINGS.logo); expect(j.defaultOgImage).toBe(SETTINGS.ogImage); expect(j.settingsHash).toMatch(/^[0-9a-f]{16}$/); expect(j.titleTemplate).toBe('%s | Acme Utilities'); expect(j.shell).toContain('<span>Acme Utilities</span>');
  });
  it('the SEO audit passes on the rebranded build', async () => {
    const r = await new Promise((resolve) => { const p = spawn(process.execPath, ['scripts/seo-audit.js'], { cwd: root, env: { ...process.env, DIST_DIR: dist } }); let out = ''; p.stdout.on('data', (d) => (out += d)); p.stderr.on('data', (d) => (out += d)); p.on('close', (code) => resolve({ code, out })); });
    expect(r.code, r.out.slice(-1500)).toBe(0);
  }, 120000);
});

describe('build safety', () => {
  it('without any settings the defaults are unchanged (default domain and brand)', async () => {
    const d = path.join(tmp, 'dist-default'); const r = await run({}, d); expect(r.code, r.out).toBe(0);
    expect(read(d, 'sitemap.xml')).toContain(`https://${OLD_HOST}/`); expect(read(d, 'index.html')).toContain(`alt="${defaultSite.name}"`); expect(read(d, 'index.html')).toContain('type="image/png"');
    // domain and brand consistency of the default build
    expect(defaultSite.domain).toBe('https://toolhubs24.com'); expect(defaultSite.name).toBe('ToolHubs24');
    const home = read(d, 'index.html'), tool = read(d, 'compress-image-to-100kb/index.html');
    expect(home).toContain('<link rel="canonical" href="https://toolhubs24.com/">'); expect(home).toContain('<meta property="og:url" content="https://toolhubs24.com/">'); expect(home).toContain('<meta property="og:site_name" content="ToolHubs24">');
    expect(tool).toContain('<link rel="canonical" href="https://toolhubs24.com/compress-image-to-100kb/">'); expect(tool).toMatch(/<title>[^<]*ToolHubs24[^<]*<\/title>/);
    expect(read(d, 'robots.txt')).toContain('Sitemap: https://toolhubs24.com/sitemap.xml'); expect(read(d, 'sitemap.xml')).not.toContain('pages.dev');
    const ld = [...home.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map((m) => JSON.parse(m[1])); const org = ld.find((o) => o['@type'] === 'Organization');
    expect(org.name).toBe('ToolHubs24'); expect(org.url).toBe('https://toolhubs24.com/'); expect(org.logo).toBe('https://toolhubs24.com/images/brand/toolhubs24-icon-512.png');
    expect(home).toContain('<link rel="icon" href="/favicon.png" type="image/png">'); expect(home).toContain('<link rel="icon" href="/favicon.ico" sizes="any">'); expect(home).toContain('class="brand-logo"'); expect(home).not.toContain('<span>ToolHubs24</span>');
    for (const f of ['public/favicon.png', 'public/favicon.ico', 'public/images/brand/toolhubs24-logo.png', 'public/images/brand/toolhubs24-logo-600.png', 'public/images/brand/toolhubs24-icon-64.png', 'public/images/brand/toolhubs24-icon-192.png', 'public/images/brand/toolhubs24-icon-512.png', 'public/images/apple-touch-icon.png']) expect(fs.existsSync(path.join(root, f)), f).toBe(true);
  }, 120000);
  it('loads the settings from SETTINGS_URL (the public /api/site-settings endpoint)', async () => {
    const srv = http.createServer((q, s) => { s.setHeader('Content-Type', 'application/json'); s.end(JSON.stringify({ settings: { brandName: 'Remote Brand' }, hash: 'x' })); }); await new Promise((ok) => srv.listen(0, '127.0.0.1', ok));
    try { const d = path.join(tmp, 'dist-url'); const r = await run({ SETTINGS_URL: `http://127.0.0.1:${srv.address().port}/api/site-settings` }, d); expect(r.code, r.out).toBe(0); expect(read(d, 'index.html')).toContain('<span>Remote Brand</span>'); } finally { srv.close(); }
  }, 120000);
  it('stops (so the previous deployment stays live) when the settings cannot be loaded, unless SETTINGS_OPTIONAL=1', async () => {
    const d = path.join(tmp, 'dist-fail'); const r = await run({ SETTINGS_URL: 'http://127.0.0.1:9/api/site-settings' }, d); expect(r.code).toBe(1); expect(r.out).toContain('could not be loaded'); expect(fs.existsSync(path.join(d, 'index.html'))).toBe(false);
    const o = await run({ SETTINGS_URL: 'http://127.0.0.1:9/api/site-settings', SETTINGS_OPTIONAL: '1' }, path.join(tmp, 'dist-opt')); expect(o.code, o.out).toBe(0); expect(o.out).toContain('WARNING');
  }, 120000);
  it('refuses invalid settings and invalid domains instead of publishing them', async () => {
    const f = path.join(tmp, 'bad.json'); fs.writeFileSync(f, JSON.stringify({ settings: { logo: 'javascript:alert(1)' } })); const a = await run({ SETTINGS_FILE: f }, path.join(tmp, 'dist-bad1')); expect(a.code).toBe(1); expect(a.out).toContain('invalid dashboard settings');
    const b = await run({ SITE_DOMAIN: 'http://example.com/path' }, path.join(tmp, 'dist-bad2')); expect(b.code).not.toBe(0); expect(b.out).toMatch(/website address/);
  }, 120000);
});
