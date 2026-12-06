import { words } from '../text-processing/counts.js';
export const escAttr = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const isUrl = (u) => { try { const x = new URL(u); return x.protocol === 'http:' || x.protocol === 'https:'; } catch { return false; } };
export { isUrl };
export function metaTags(o) {
  const out = []; const warnings = [];
  if (!o.title) throw new Error('Enter a page title');
  if (o.title.length > 60) warnings.push(`Title is ${o.title.length} characters; search results often truncate after about 60.`);
  if (o.description && o.description.length > 160) warnings.push(`Description is ${o.description.length} characters; it is often truncated after about 155–160.`);
  if (o.url && !isUrl(o.url)) throw new Error('The page URL must start with http:// or https://');
  if (o.image && !isUrl(o.image)) throw new Error('The image URL must start with http:// or https://');
  out.push('<meta charset="utf-8">', '<meta name="viewport" content="width=device-width, initial-scale=1">', `<title>${escAttr(o.title)}</title>`);
  if (o.description) out.push(`<meta name="description" content="${escAttr(o.description)}">`);
  if (o.keywords) out.push(`<meta name="keywords" content="${escAttr(o.keywords)}">`);
  if (o.author) out.push(`<meta name="author" content="${escAttr(o.author)}">`);
  out.push(`<meta name="robots" content="${o.noindex ? 'noindex' : 'index'},${o.nofollow ? 'nofollow' : 'follow'}">`);
  if (o.url) out.push(`<link rel="canonical" href="${escAttr(o.url)}">`);
  if (o.og) {
    out.push('<meta property="og:type" content="website">', `<meta property="og:title" content="${escAttr(o.title)}">`);
    if (o.description) out.push(`<meta property="og:description" content="${escAttr(o.description)}">`);
    if (o.url) out.push(`<meta property="og:url" content="${escAttr(o.url)}">`);
    if (o.siteName) out.push(`<meta property="og:site_name" content="${escAttr(o.siteName)}">`);
    if (o.image) out.push(`<meta property="og:image" content="${escAttr(o.image)}">`);
  }
  if (o.twitter) {
    out.push(`<meta name="twitter:card" content="${o.image ? 'summary_large_image' : 'summary'}">`, `<meta name="twitter:title" content="${escAttr(o.title)}">`);
    if (o.description) out.push(`<meta name="twitter:description" content="${escAttr(o.description)}">`);
    if (o.image) out.push(`<meta name="twitter:image" content="${escAttr(o.image)}">`);
  }
  return { html: out.join('\n'), warnings };
}
const STOP = new Set('a an and are as at be but by for from has have he her his i if in into is it its of on or our she so that the their them there they this to was we were what when which who will with you your not no do does did can could would should than then also just about over under more most'.split(' '));
export function keywordDensity(text, { n = 1, ignoreStopWords = true, minLength = 2 } = {}) {
  const ws = words(text).map((w) => w.toLowerCase().replace(/^['’-]+|['’-]+$/g, '')).filter(Boolean);
  const total = ws.length; const freq = new Map();
  for (let i = 0; i + n <= ws.length; i++) {
    const g = ws.slice(i, i + n); if (n === 1 && (g[0].length < minLength || (ignoreStopWords && STOP.has(g[0])))) continue;
    if (n > 1 && ignoreStopWords && (STOP.has(g[0]) || STOP.has(g[n - 1]))) continue;
    const k = g.join(' '); freq.set(k, (freq.get(k) || 0) + 1);
  }
  const rows = [...freq].map(([k, c]) => ({ keyword: k, count: c, density: total ? (c / total) * 100 : 0 })).sort((a, b) => b.count - a.count || a.keyword.localeCompare(b.keyword));
  return { total, rows };
}
export function sitemapXml(urls, { changefreq = '', priority = '', lastmod = '' } = {}) {
  const list = urls.map((u) => u.trim()).filter(Boolean);
  if (!list.length) throw new Error('Enter at least one URL');
  if (list.length > 50000) throw new Error('A sitemap file can contain at most 50,000 URLs');
  const bad = list.filter((u) => !isUrl(u)); if (bad.length) throw new Error(`Not a valid http(s) URL: ${bad[0]}`);
  if (changefreq && !['always', 'hourly', 'daily', 'weekly', 'monthly', 'yearly', 'never'].includes(changefreq)) throw new Error('Invalid change frequency');
  if (priority !== '' && !(Number(priority) >= 0 && Number(priority) <= 1)) throw new Error('Priority must be between 0.0 and 1.0');
  if (lastmod && !/^\d{4}-\d{2}-\d{2}$/.test(lastmod)) throw new Error('Last modified must be a date like 2026-01-31');
  const uniq = [...new Set(list)];
  const body = uniq.map((u) => `  <url>\n    <loc>${escAttr(u).replace(/'/g, '&apos;')}</loc>${lastmod ? `\n    <lastmod>${lastmod}</lastmod>` : ''}${changefreq ? `\n    <changefreq>${changefreq}</changefreq>` : ''}${priority !== '' ? `\n    <priority>${Number(priority).toFixed(1)}</priority>` : ''}\n  </url>`).join('\n');
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${body}\n</urlset>\n`;
}
export function robotsTxt({ groups, sitemaps = [], host = '' }) {
  const lines = [];
  for (const g of groups) {
    if (!g.agent?.trim()) throw new Error('Every rule group needs a user-agent (use * for all crawlers)');
    lines.push(`User-agent: ${g.agent.trim()}`);
    const allow = (g.allow || []).filter(Boolean), dis = (g.disallow || []).filter((x) => x !== undefined);
    for (const p of [...(g.disallow || [])]) { if (p !== '' && !p.startsWith('/') && !p.startsWith('*')) throw new Error(`Paths must start with “/”: ${p}`); }
    for (const p of allow) if (!p.startsWith('/') && !p.startsWith('*')) throw new Error(`Paths must start with “/”: ${p}`);
    allow.forEach((p) => lines.push(`Allow: ${p}`));
    if (!(g.disallow || []).length && !allow.length) lines.push('Disallow:'); else (g.disallow || []).forEach((p) => lines.push(`Disallow: ${p}`));
    if (g.crawlDelay) lines.push(`Crawl-delay: ${g.crawlDelay}`);
    lines.push('');
  }
  for (const s of sitemaps.filter(Boolean)) { if (!isUrl(s)) throw new Error(`Sitemap must be a full URL: ${s}`); lines.push(`Sitemap: ${s}`); }
  return lines.join('\n').trim() + '\n';
}
/** Approximate truncation: titles ~600px wide (Arial 20px), descriptions ~160 chars. Measure function injected for testability. */
export function snippet({ title, url, description }, measure = (t) => t.length * 10.5) {
  const fit = (text, limit, m) => { if (m(text) <= limit) return { text, cut: false }; let lo = 0, hi = text.length; while (lo < hi) { const mid = (lo + hi + 1) >> 1; if (m(text.slice(0, mid) + '…') <= limit) lo = mid; else hi = mid - 1; } return { text: text.slice(0, lo).trimEnd() + '…', cut: true }; };
  const t = fit(title || 'Page title', 600, measure);
  const d = description ? fit(description, 960, (x) => x.length * 6) : { text: '', cut: false };
  let crumb = url || 'https://example.com/page'; try { const u = new URL(crumb); crumb = u.hostname + u.pathname.split('/').filter(Boolean).map((p) => ' › ' + p).join(''); } catch {}
  return { title: t.text, titleCut: t.cut, description: d.text, descCut: d.cut, crumb };
}
