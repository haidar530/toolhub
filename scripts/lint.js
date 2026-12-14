// Static checks on the built site (run `npm run build` first). Exits 1 on errors.
import fs from 'node:fs';
import path from 'node:path';
const dist = process.env.DIST_DIR ? path.resolve(process.env.DIST_DIR) : path.resolve(import.meta.dirname, '../dist');
const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]));
const pages = walk(dist).filter((f) => f.endsWith('.html'));
const errs = [], warns = [], titles = new Map(), descs = new Map();
const rel = (f) => '/' + path.relative(dist, f);
for (const f of pages) {
  const h = fs.readFileSync(f, 'utf8'), p = rel(f), e = (m) => errs.push(`${p}: ${m}`), w = (m) => warns.push(`${p}: ${m}`);
  const title = (h.match(/<title>([^<]*)<\/title>/) || [])[1], desc = (h.match(/<meta name="description" content="([^"]*)"/) || [])[1];
  const noindex = /<meta name="robots" content="[^"]*noindex/.test(h);
  if (!title) e('missing <title>'); else { if (title.length > 70) w(`title is ${title.length} chars`); if (!noindex) titles.set(title, [...(titles.get(title) || []), p]); }
  if (!desc && !p.endsWith('404.html')) e('missing meta description'); else if (desc) { if (desc.length > 170) w(`description is ${desc.length} chars`); if (!noindex) descs.set(desc, [...(descs.get(desc) || []), p]); }
  if (!/<html lang="en"/.test(h)) e('missing <html lang="en">');
  if (!/<meta name="viewport"/.test(h)) e('missing viewport meta');
  const h1 = (h.match(/<h1[\s>]/g) || []).length; if (h1 !== 1) e(`expected one <h1>, found ${h1}`);
  if (!p.endsWith('404.html') && !noindex && !/<link rel="canonical" href="[^"]+"/.test(h)) e('missing canonical');
  if (/\son[a-z]+\s*=\s*["']/i.test(h.replace(/<script[\s\S]*?<\/script>/g, ''))) e('inline event handler (blocked by CSP)');
  for (const m of h.matchAll(/<img\b[^>]*>/g)) if (!/\balt=/.test(m[0])) e(`<img> without alt: ${m[0].slice(0, 80)}`);
  for (const m of h.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)) { try { JSON.parse(m[1]); } catch { e('invalid JSON-LD'); } }
  if (/class="[^"]*\bad-slot\b/.test(h)) e('ad slot rendered while ads should be disabled');
  if (/adsbygoogle|pagead2\.googlesyndication/.test(h)) e('AdSense script present while disabled');
  if (/<script[^>]+src="https?:\/\//.test(h)) e('external script');
  if (/lorem ipsum dolor/i.test(h) && !/lorem-ipsum-generator/.test(p)) w('contains lorem ipsum text');
}
for (const [t, ps] of titles) if (ps.length > 1) errs.push(`duplicate title "${t}" on ${ps.join(', ')}`);
for (const [t, ps] of descs) if (ps.length > 1) errs.push(`duplicate description on ${ps.slice(0, 4).join(', ')}`);
console.log(`${pages.length} pages checked: ${errs.length} errors, ${warns.length} warnings`);
warns.slice(0, 20).forEach((x) => console.warn('warn:', x)); errs.slice(0, 50).forEach((x) => console.error('error:', x));
process.exit(errs.length ? 1 : 0);
