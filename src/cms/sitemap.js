import * as S from './store.js';
import { getSiteData, originOf } from './site-data.js';
const x = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
export async function blogSitemap(request, env) {
  const site = await getSiteData(env, request); const origin = originOf(env, site);
  let rows = []; if (env.DB) { try { rows = await S.sitemapEntries(env.DB); } catch { rows = []; } }
  const urls = [`  <url><loc>${x(origin + '/blog/')}</loc>${rows[0] ? `<lastmod>${x(rows[0].updated_at.slice(0, 10))}</lastmod>` : ''}</url>`].filter(() => rows.length > 0)
    .concat(rows.map((r) => `  <url><loc>${x(`${origin}/blog/${r.slug}/`)}</loc><lastmod>${x((r.updated_at || r.published_at).slice(0, 10))}</lastmod></url>`));
  return new Response(`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join('\n')}\n</urlset>\n`, { headers: { 'Content-Type': 'application/xml; charset=utf-8', 'Cache-Control': 'public, max-age=300, s-maxage=300', 'X-Content-Type-Options': 'nosniff' } });
}
