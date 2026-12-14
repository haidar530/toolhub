// Technical SEO audit of the built site (run `npm run build` first). Prints findings; exits 1 on errors.
// Usage: node scripts/seo-audit.js [--json]
import fs from 'node:fs';
import path from 'node:path';
import { tools, isPublished } from '../src/config/tools.registry.js';
import { site } from '../src/config/site.config.js';
const dist = process.env.DIST_DIR ? path.resolve(process.env.DIST_DIR) : path.resolve(import.meta.dirname, '../dist');
const read = (p) => fs.readFileSync(path.join(dist, p), 'utf8');
// the domain the site was actually built with (it can come from the SITE_DOMAIN variable)
const builtDomain = (() => { try { return JSON.parse(read('_cms/site.json')).domain; } catch { return ''; } })();
const origin = (builtDomain || site.domain).replace(/\/$/, '');
const pubTools = tools.filter(isPublished), unpub = tools.filter((t) => !isPublished(t));
const errs = [], warns = [], info = {};
const decode = (s) => s.replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'");
const strip = (h) => decode(h.replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>|<svg[\s\S]*?<\/svg>/g, ' ').replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim();
const pageInfo = (url) => {
  const f = url === '/' ? 'index.html' : url.slice(1) + 'index.html', h = read(f);
  const m = (re) => (h.match(re) || [])[1];
  const main = (h.match(/<main[\s\S]*?<\/main>/) || [''])[0], article = (h.match(/<article class="prose"[\s\S]*?<\/article>/) || [main])[0];
  return { url, h, title: decode(m(/<title>([^<]*)<\/title>/) || ''), desc: decode(m(/<meta name="description" content="([^"]*)"/) || ''), canonical: m(/<link rel="canonical" href="([^"]*)"/), h1s: [...h.matchAll(/<h1[^>]*>([\s\S]*?)<\/h1>/g)].map((x) => strip(x[1])), robots: m(/<meta name="robots" content="([^"]*)"/), og: Object.fromEntries([...h.matchAll(/<meta property="og:([a-z:_]+)" content="([^"]*)"/g)].map((x) => [x[1], decode(x[2])])), tw: [...h.matchAll(/<meta name="twitter:([a-z:_]+)" content="([^"]*)"/g)].map((x) => x[1]), ld: [...h.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map((x) => { try { return JSON.parse(x[1])['@type']; } catch { return 'INVALID'; } }), words: strip(article).split(' ').filter(Boolean).length, text: strip(article).toLowerCase(), main, links: [...main.matchAll(/<a [^>]*href="(\/[^"#?]*)/g)].map((x) => x[1]) };
};
const pages = pubTools.map((t) => ({ t, ...pageInfo(t.url) }));
const dup = (key, label, lim) => { const m = new Map(); for (const p of pages) m.set(p[key], [...(m.get(p[key]) || []), p.url]); for (const [k, v] of m) if (v.length > 1) errs.push(`duplicate ${label} "${k.slice(0, 60)}" on ${v.join(', ')}`); };
dup('title', 'title'); dup('desc', 'meta description');
const h1map = new Map(); for (const p of pages) h1map.set(p.h1s[0], [...(h1map.get(p.h1s[0]) || []), p.url]); for (const [k, v] of h1map) if (v.length > 1) errs.push(`duplicate H1 "${k}" on ${v.join(', ')}`);
const inbound = {}; for (const p of pages) for (const l of new Set(p.links)) if (l !== p.url) inbound[l] = (inbound[l] || 0) + 1;
const near = [];
const shingles = (s) => { const w = s.split(' '), set = new Set(); for (let i = 0; i + 5 <= w.length; i++) set.add(w.slice(i, i + 5).join(' ')); return set; };
const sh = pages.map((p) => shingles(p.text));
for (let i = 0; i < pages.length; i++) for (let j = i + 1; j < pages.length; j++) { let c = 0; for (const x of sh[i]) if (sh[j].has(x)) c++; const sim = c / Math.min(sh[i].size, sh[j].size || 1); if (sim > 0.5) near.push([pages[i].url, pages[j].url, Math.round(sim * 100)]); }
const stats = { titleLen: [], descLen: [], words: [] };
for (const p of pages) {
  const e = (m) => errs.push(`${p.url}: ${m}`), w = (m) => warns.push(`${p.url}: ${m}`);
  stats.titleLen.push(p.title.length); stats.descLen.push(p.desc.length); stats.words.push(p.words);
  if (!p.title) e('no title'); else if (p.title.length > 70) w(`title ${p.title.length} chars`); else if (p.title.length < 20) w(`title short (${p.title.length})`);
  if (!p.desc) e('no description'); else if (p.desc.length > 170) w(`description ${p.desc.length} chars`); else if (p.desc.length < 70) w(`description short (${p.desc.length})`);
  if (p.h1s.length !== 1) e(`${p.h1s.length} H1 elements`);
  if (p.canonical !== origin + p.url) e(`canonical is ${p.canonical}, expected ${origin + p.url}`);
  if (!/index,follow/.test(p.robots || '')) e(`robots meta is ${p.robots}`);
  for (const k of ['title', 'description', 'url', 'image', 'type', 'site_name']) if (!p.og[k]) e(`missing og:${k}`);
  if (p.og.url !== origin + p.url) e('og:url differs from canonical');
  if (!/^https:\/\//.test(p.og.image || '')) e('og:image is not an absolute https URL');
  if (p.og.image?.startsWith(origin) && !p.og.image.startsWith(origin + '/media/') && !fs.existsSync(path.join(dist, p.og.image.slice(origin.length)))) e(`og:image file missing in dist: ${p.og.image}`);
  if (!p.tw.includes('card') || !p.tw.includes('image')) e('missing twitter card tags');
  for (const t of ['BreadcrumbList', 'WebApplication']) if (!p.ld.includes(t)) e(`missing ${t} JSON-LD`);
  if (p.ld.includes('INVALID')) e('invalid JSON-LD');
  if (p.words < 250) w(`thin content: ${p.words} words`);
  if ((inbound[p.url] || 0) < 2) w(`only ${inbound[p.url] || 0} internal links from other tool pages`);
}
// sitemap + robots
const sm = read('sitemap.xml'), locs = [...sm.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => decode(m[1]));
const smPaths = locs.map((l) => l.replace(origin, ''));
if (new Set(locs).size !== locs.length) errs.push('sitemap has duplicate URLs');
for (const l of locs) if (!l.startsWith(origin + '/')) errs.push(`sitemap URL on another origin: ${l}`);
for (const u of smPaths) { const f = path.join(dist, u === '/' ? 'index.html' : u + 'index.html'); if (!fs.existsSync(f)) { errs.push(`sitemap URL has no page: ${u}`); continue; } if (/noindex/.test(fs.readFileSync(f, 'utf8').match(/<meta name="robots" content="([^"]*)"/)?.[1] || '')) errs.push(`sitemap lists a noindex page: ${u}`); }
for (const t of unpub) { if (smPaths.includes(t.url)) errs.push(`unpublished tool in sitemap: ${t.slug}`); if (fs.existsSync(path.join(dist, t.slug))) errs.push(`unpublished tool built: ${t.slug}`); }
for (const t of pubTools) if (!smPaths.includes(t.url)) errs.push(`published tool missing from sitemap: ${t.slug}`);
const robots = read('robots.txt'); if (!robots.includes(`Sitemap: ${origin}/sitemap.xml`)) errs.push('robots.txt lacks the sitemap line'); if (/Disallow:\s*\/\s*$/m.test(robots)) errs.push('robots.txt blocks the whole site');
const blogDirs = fs.existsSync(path.join(dist, 'blog')) ? fs.readdirSync(path.join(dist, 'blog'), { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => d.name) : [];
for (const d of blogDirs) { const h = read(`blog/${d}/index.html`); if (/noindex/.test(h) && smPaths.includes(`/blog/${d}/`)) errs.push(`noindex article in sitemap: ${d}`); }
const avg = (a) => Math.round(a.reduce((x, y) => x + y, 0) / a.length), mm = (a) => `${Math.min(...a)}–${Math.max(...a)} (avg ${avg(a)})`;
info.tools = { published: pubTools.length, unpublished: unpub.map((t) => t.slug), titleLen: mm(stats.titleLen), descLen: mm(stats.descLen), words: mm(stats.words), thin: pages.filter((p) => p.words < 250).length, nearDuplicates: near, sitemapUrls: locs.length, blogArticlesBuilt: blogDirs.length };
info.fewestInbound = Object.entries(inbound).sort((a, b) => a[1] - b[1]).slice(0, 5);
console.log(JSON.stringify(info, null, 1)); warns.slice(0, 40).forEach((x) => console.warn('warn:', x)); console.log(`${warns.length} warnings`); errs.slice(0, 60).forEach((x) => console.error('error:', x)); console.log(`${errs.length} errors`);
process.exit(errs.length ? 1 : 0);
