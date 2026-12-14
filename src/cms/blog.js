// Public blog routes: /blog/, /blog/page/N/, /blog/category/<slug>/, /blog/<slug>/. Rendered on the server from D1 on every (cached) request.
import * as S from './store.js';
import { getSiteData, originOf, absUrl } from './site-data.js';
import { renderListing, renderArticle, renderNotFound, fillShell, fullTitle } from './render.js';

const PER_PAGE = 9;
const html = (s, status = 200, extra = {}) => new Response(s, { status, headers: { 'Content-Type': 'text/html; charset=utf-8', 'X-Content-Type-Options': 'nosniff', ...extra } });
const redirect = (to, status = 301) => new Response(null, { status, headers: { Location: to, 'Cache-Control': 'public, max-age=300' } });

function page(site, shell, origin, r, status = 200) {
  const v = { title: fullTitle(site, r.title), description: r.description, canonical: r.canonical || origin + '/blog/', image: r.image || absUrl(origin, site.defaultOgImage), imageAlt: r.imageAlt || '', ogType: r.ogType, robots: r.robots, ogTitle: r.ogTitle ? fullTitle(site, r.ogTitle) : '', ogDescription: r.ogDescription, extraHead: r.extraHead, body: r.body };
  let out = fillShell(shell(r.current), v);
  return html(out, status, { ...(site.responseHeaders || {}), 'Cache-Control': status === 200 ? 'public, max-age=60, s-maxage=60' : 'no-store', ...(r.robots.startsWith('noindex') ? { 'X-Robots-Tag': 'noindex, follow' } : {}) });
}

export async function handleBlog(request, env) {
  const url = new URL(request.url);
  if (request.method !== 'GET' && request.method !== 'HEAD') return new Response('Method not allowed', { status: 405, headers: { Allow: 'GET, HEAD' } });
  const site = await getSiteData(env, request); const origin = originOf(env, site);
  const shell = () => site.shell;
  let path = url.pathname;
  if (path === '/blog') return redirect('/blog/' + url.search);
  const seg = path.replace(/^\/blog\//, '').split('/').filter(Boolean);
  const hasDb = !!env.DB;
  const q = (url.searchParams.get('q') || '').trim().slice(0, 80);
  const lists = async (opts, filter, pageNo) => {
    const res = await S.listArticles(env.DB, { publicOnly: true, perPage: PER_PAGE, page: pageNo, ...opts });
    const categories = await S.listCategories(env.DB, { publicOnly: true });
    const rendered = renderListing({ origin, site, articles: res.items, total: res.total, page: res.page, pages: res.pages, categories, filter, q });
    rendered.outOfRange = pageNo > res.pages; return rendered;
  };
  try {
    // ----- listing
    if (seg.length === 0 || (seg[0] === 'page' && seg.length === 2)) {
      const n = seg.length ? parseInt(seg[1], 10) : 1; if (!(n >= 1) || (seg.length && n === 1)) return seg.length ? redirect('/blog/' + url.search) : null;
      if (!hasDb) return page(site, shell, origin, renderListing({ origin, site, articles: [], total: 0, page: 1, pages: 1, categories: [], filter: null, q: '' }));
      const r = await lists({ q }, null, n);
      if (r.outOfRange) return page(site, shell, origin, renderNotFound(), 404);
      return page(site, shell, origin, r);
    }
    if (seg[0] === 'category' && seg.length >= 2) {
      if (!hasDb) return null; const cat = await S.getCategoryBySlug(env.DB, seg[1]); if (!cat) return page(site, shell, origin, renderNotFound(), 404);
      const n = seg[2] === 'page' ? parseInt(seg[3], 10) || 1 : 1;
      return page(site, shell, origin, await lists({ categorySlug: cat.slug, q }, { type: 'category', slug: cat.slug, name: cat.name, description: cat.description }, n));
    }
    // ----- article
    if (seg.length === 1) {
      if (!path.endsWith('/')) return redirect(`/blog/${seg[0]}/` + url.search);
      if (hasDb) {
        const a = await S.getArticleBySlug(env.DB, seg[0], { publicOnly: true });
        if (a) {
          const related = await S.relatedArticles(env.DB, a, 3);
          const tools = (a.related_tools || []).map((s) => site.tools.find((t) => t.slug === s)).filter(Boolean);
          return page(site, shell, origin, renderArticle({ origin, site, article: a, related, tools }));
        }
        const moved = await S.findRedirectSlug(env.DB, seg[0]); if (moved) return redirect(`/blog/${moved}/`);
      }
      return null; // not a database article: fall through to any static page, otherwise the 404 below
    }
  } catch (e) {
    return html('<!doctype html><title>Temporarily unavailable</title><p>The blog is temporarily unavailable. Please try again shortly.</p>', 503, { 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex' });
  }
  return null;
}

/** Wraps handleBlog: falls back to static assets (so existing static pages keep working) and to a 404 page. */
export async function blogResponse(request, env) {
  const r = await handleBlog(request, env);
  if (r) return r;
  const a = await env.ASSETS.fetch(request);
  if (a.status !== 404) return a;
  const site = await getSiteData(env, request);
  const resp = page(site, () => site.shell, originOf(env, site), renderNotFound(), 404);
  return resp;
}
