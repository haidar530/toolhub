// Verifies that every internal link, asset and sitemap URL in dist/ resolves to a file. Exits 1 on any broken one.
import fs from 'node:fs';
import path from 'node:path';
const dist = process.env.DIST_DIR ? path.resolve(process.env.DIST_DIR) : path.resolve(import.meta.dirname, '../dist');
const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]));
const exists = (u) => { const clean = decodeURI(u.split('#')[0].split('?')[0]); if (!clean) return true; const f = path.join(dist, clean); return fs.existsSync(f) && (fs.statSync(f).isFile() || fs.existsSync(path.join(f, 'index.html'))); };
const bad = []; let n = 0;
for (const f of walk(dist).filter((x) => x.endsWith('.html'))) {
  const h = fs.readFileSync(f, 'utf8'), page = '/' + path.relative(dist, f);
  const ids = new Set([...h.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]));
  for (const m of h.matchAll(/\s(?:href|src)="([^"]+)"/g)) {
    const u = m[1]; if (/^(https?:|mailto:|tel:|data:|blob:|javascript:)/.test(u)) continue; n++;
    if (u.startsWith('#')) { if (u.length > 1 && !ids.has(u.slice(1))) bad.push(`${page}: missing anchor ${u}`); continue; }
    if (!u.startsWith('/')) { bad.push(`${page}: relative URL ${u}`); continue; }
    if (!exists(u)) bad.push(`${page}: broken ${u}`);
  }
}
const sm = path.join(dist, 'sitemap.xml');
if (fs.existsSync(sm)) for (const m of fs.readFileSync(sm, 'utf8').matchAll(/<loc>https?:\/\/[^/]+(\/[^<]*)<\/loc>/g)) { n++; if (!exists(m[1])) bad.push(`sitemap: ${m[1]} does not exist`); } else bad.push('sitemap.xml missing');
console.log(`${n} internal references checked: ${bad.length} broken`); bad.slice(0, 40).forEach((b) => console.error('error:', b)); process.exit(bad.length ? 1 : 0);
