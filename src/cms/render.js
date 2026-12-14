// Server-side rendering of public blog pages (initial HTML response contains the full content and SEO metadata).
import { buildArticleSeo, readingMinutes } from './seo.js';
import { htmlToText } from './sanitize.js';

export const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
const fmtDate = (iso) => new Date(iso).toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric', timeZone: 'UTC' });
const jsonLd = (o) => JSON.stringify(o).replace(/</g, '\\u003c').replace(/>/g, '\\u003e').replace(/&/g, '\\u0026').replace(/\u2028/g, '\\u2028').replace(/\u2029/g, '\\u2029');

const T = { title: '@@TITLE@@', desc: '@@DESC@@', canon: '@@CANON@@', image: '@@IMAGE@@', alt: '@@ALT@@', type: '@@OGTYPE@@', robots: '@@ROBOTS@@', extra: '@@EXTRA@@', body: '@@BODY@@', ogTitle: '@@OGTITLE@@', ogDesc: '@@OGDESC@@' };
export const SHELL_TOKENS = T;

/** values: { title (full), description, canonical, image, imageAlt, ogType, robots, ogTitle, ogDescription, extraHead, body } */
export function fillShell(shell, v) {
  const rep = (s, token, val) => s.split(token).join(val);
  let s = shell;
  s = rep(s, T.ogTitle, esc(v.ogTitle || v.title)); s = rep(s, T.ogDesc, esc(v.ogDescription || v.description));
  s = rep(s, T.title, esc(v.title)); s = rep(s, T.desc, esc(v.description)); s = rep(s, T.canon, esc(v.canonical)); s = rep(s, T.image, esc(v.image));
  s = rep(s, T.alt, esc(v.imageAlt || '')); s = rep(s, T.type, esc(v.ogType || 'website')); s = rep(s, T.robots, esc(v.robots));
  s = rep(s, T.extra, v.extraHead || ''); s = rep(s, T.body, v.body); // body last: article text can never be re-scanned for tokens
  return s;
}
export const fullTitle = (site, t) => (t.includes(site.name) ? t : site.titleTemplate.replace('%s', t));

const thumb = (a) => (a.image_url ? `<img src="${esc(a.image_url)}" alt="${esc(a.image_alt)}" loading="lazy" decoding="async">` : '<span class="blog-thumb-icon" aria-hidden="true"></span>');
export function articleCard(a, { featured = false } = {}) {
  const desc = a.excerpt || a.meta_description || htmlToText(a.content_html || '').slice(0, 160);
  return `<a class="card article-card${featured ? ' article-featured' : ''}" href="/blog/${esc(a.slug)}/"><div class="thumb${a.image_url ? ' has-img' : ''}">${thumb(a)}</div><div class="body"><div class="meta">${a.category ? `<span class="badge">${esc(a.category.name)}</span>` : ''}</div><h3>${esc(a.title)}</h3><p>${esc(desc)}</p><div class="meta muted"><time datetime="${esc(a.published_at)}">${esc(fmtDate(a.published_at))}</time> · ${readingMinutes(a.word_count)} min read</div></div></a>`;
}
const breadcrumb = (items) => `<nav class="breadcrumbs" aria-label="Breadcrumb"><ol>${items.map((it, i) => (i === items.length - 1 ? `<li aria-current="page">${esc(it.name)}</li>` : `<li><a href="${esc(it.url)}">${esc(it.name)}</a></li>`)).join('')}</ol></nav>`;
const bcLd = (items, origin) => ({ '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: items.map((it, i) => ({ '@type': 'ListItem', position: i + 1, name: it.name, item: origin + it.url })) });
const ldTag = (o) => `<script type="application/ld+json">${jsonLd(o)}</script>`;

const qs = (o) => { const p = new URLSearchParams(); for (const [k, v] of Object.entries(o)) if (v) p.set(k, v); const s = p.toString(); return s ? `?${s}` : ''; };
function pagination(base, page, pages, query) {
  if (pages <= 1) return '';
  const link = (n, label, cur) => `<a class="chip${cur ? ' active' : ''}" href="${esc(n === 1 ? base + qs(query) : `${base}page/${n}/${qs(query)}`)}"${cur ? ' aria-current="page"' : ''}${label.length > 2 ? '' : ` aria-label="Page ${n}"`}>${label}</a>`;
  const nums = []; for (let n = 1; n <= pages; n++) if (n === 1 || n === pages || Math.abs(n - page) <= 2) nums.push(n);
  let html = ''; let prev = 0; for (const n of nums) { if (n - prev > 1) html += '<span class="muted" aria-hidden="true">…</span>'; html += link(n, String(n), n === page); prev = n; }
  return `<nav class="chips blog-pagination" aria-label="Pagination">${page > 1 ? link(page - 1, 'Previous') : ''}${html}${page < pages ? link(page + 1, 'Next') : ''}</nav>`;
}

/** Blog listing, category/tag/search results. */
export function renderListing({ origin, site, articles, total, page, pages, categories, filter, q, emptyDbHint }) {
  const base = filter?.type === 'category' ? `/blog/category/${filter.slug}/` : '/blog/';
  const crumbs = [{ name: 'Home', url: '/' }, { name: 'Blog', url: '/blog/' }, ...(filter?.type === 'category' ? [{ name: filter.name, url: base }] : [])];
  const heading = filter?.type === 'category' ? filter.name : filter?.type === 'tag' ? `Tagged “${filter.name}”` : q ? `Search results for “${q}”` : 'Blog';
  const lead = filter?.type === 'category' && filter.description ? filter.description : q ? `${total} ${total === 1 ? 'article' : 'articles'} found.` : 'Guides and tutorials for getting more out of the tools.';
  const cats = categories.filter((c) => c.article_count > 0);
  const chips = cats.length ? `<nav class="chips" aria-label="Article categories"><a class="chip${!filter && !q ? ' active' : ''}" href="/blog/"${!filter && !q ? ' aria-current="page"' : ''}>All</a>${cats.map((c) => `<a class="chip${filter?.slug === c.slug && filter.type === 'category' ? ' active' : ''}" href="/blog/category/${esc(c.slug)}/">${esc(c.name)}</a>`).join('')}</nav>` : '';
  const searchForm = `<form class="search-box blog-search" role="search" action="/blog/" method="get"><label class="sr-only" for="blog-q">Search articles</label><input id="blog-q" type="search" name="q" value="${esc(q || '')}" placeholder="Search articles…" maxlength="80" autocomplete="off"><button class="btn btn-primary" type="submit">Search</button></form>`;
  let list;
  if (!articles.length) list = q || filter ? `<div class="empty"><p><strong>No articles found.</strong></p><p>Try a different search or <a href="/blog/">view all articles</a>.</p></div>` : `<div class="empty"><p><strong>No articles published yet.</strong></p><p>New guides are on the way. In the meantime you can <a href="/tools/">browse all ${esc(String(site.toolCount))} tools</a>.</p></div>`;
  else { const [first, ...rest] = articles; const feat = page === 1 && !q && !filter; list = `${feat ? `<div class="blog-feature">${articleCard(first, { featured: true })}</div>` : ''}<div class="grid grid-articles">${(feat ? rest : articles).map((a) => articleCard(a)).join('')}</div>`; }
  const body = `<div class="container">${breadcrumb(crumbs)}<div class="page-head"><h1>${esc(heading)}</h1><p class="lead">${esc(lead)}</p></div>${articles.length || q || filter ? searchForm : ''}${chips}${list}${pagination(base, page, pages, q ? { q } : {})}</div>`;
  const titleBase = filter?.type === 'category' ? `${filter.name} – Blog` : filter?.type === 'tag' ? `${filter.name} – Blog` : q ? 'Search – Blog' : 'Blog – Guides and Tutorials';
  const canonicalPath = base + (page > 1 ? `page/${page}/` : '');
  const noindex = !!q || filter?.type === 'tag' || (!articles.length && !filter);
  const ld = [bcLd(crumbs, origin)];
  if (articles.length && !q && !filter && page === 1) ld.push({ '@context': 'https://schema.org', '@type': 'CollectionPage', name: `${site.name} Blog`, url: origin + '/blog/', hasPart: articles.map((a) => ({ '@type': 'BlogPosting', headline: a.title, url: `${origin}/blog/${a.slug}/` })) });
  const prevNext = [page > 1 ? `<link rel="prev" href="${esc(origin + (page === 2 ? base : `${base}page/${page - 1}/`))}">` : '', page < pages ? `<link rel="next" href="${esc(`${origin}${base}page/${page + 1}/`)}">` : ''].join('');
  return { body, title: titleBase + (page > 1 ? ` (page ${page})` : ''), description: filter?.description || 'Guides and tutorials for compressing images, working with PDFs, QR codes, passwords, SEO files and more.', canonical: origin + canonicalPath, robots: noindex ? 'noindex,follow' : 'index,follow,max-image-preview:large', extraHead: prevNext + ld.map(ldTag).join(''), ogType: 'website', current: '/blog/' };
}

export function renderArticle({ origin, site, article: a, related, tools, authorCount }) {
  const seo = buildArticleSeo(a, { origin, siteName: site.name, logoUrl: site.logo, defaultImage: site.defaultOgImage });
  const crumbs = [{ name: 'Home', url: '/' }, { name: 'Blog', url: '/blog/' }, ...(a.category ? [{ name: a.category.name, url: `/blog/category/${a.category.slug}/` }] : []), { name: a.title, url: `/blog/${a.slug}/` }];
  const hero = a.image_url ? `<figure class="article-hero"><img src="${esc(a.image_url)}" alt="${esc(a.image_alt)}"${a.image_w ? ` width="${a.image_w}" height="${a.image_h}"` : ''} decoding="async" fetchpriority="high"></figure>` : '';
  const toolCards = (tools || []).length ? `<h2 id="related-tools">Related tools</h2><div class="grid grid-tools related-tools">${tools.map((t) => `<a class="card tool-card" href="${esc(t.url)}"><span class="tool-card-top"><span class="ico-badge" aria-hidden="true">${t.iconSvg || ''}</span></span><h3>${esc(t.name)}</h3><p>${esc(t.description)}</p><span class="btn btn-primary btn-sm tool-card-btn">Use Tool<span class="sr-only"> ${esc(t.name)}</span></span></a>`).join('')}</div>` : '';
  const author = a.author ? `<aside class="card author-box" aria-label="About the author"><strong>${esc(a.author.name)}</strong>${a.author.bio ? `<p>${esc(a.author.bio)}</p>` : ''}${a.author.website ? `<p><a href="${esc(a.author.website)}" rel="noopener noreferrer nofollow" target="_blank">Website</a></p>` : ''}</aside>` : '';
  const tags = a.tags?.length ? `<p class="article-tags" aria-label="Tags">${a.tags.map((t) => `<a class="chip" href="/blog/?q=${encodeURIComponent(t.name)}">${esc(t.name)}</a>`).join(' ')}</p>` : '';
  const more = related.length ? `<h2 id="more-articles">Related articles</h2><div class="grid grid-articles">${related.map((x) => articleCard(x)).join('')}</div>` : '';
  const updated = a.updated_at && a.updated_at.slice(0, 10) > (a.published_at || '').slice(0, 10) ? ` · Updated <time datetime="${esc(a.updated_at)}">${esc(fmtDate(a.updated_at))}</time>` : '';
  const body = `<div class="container">${breadcrumb(crumbs)}<article class="prose article" style="margin:0 auto 2rem"><div class="meta" style="margin-bottom:.6rem">${a.category ? `<a class="badge" href="/blog/category/${esc(a.category.slug)}/">${esc(a.category.name)}</a>` : ''}</div>
<h1>${esc(a.title)}</h1>${a.excerpt ? `<p class="lead muted">${esc(a.excerpt)}</p>` : ''}
<p class="byline muted">${a.author ? `By ${esc(a.author.name)} · ` : ''}<time datetime="${esc(a.published_at)}">${esc(fmtDate(a.published_at))}</time>${updated} · ${readingMinutes(a.word_count)} min read</p>
${hero}<div class="article-body">${a.content_html}</div>${tags}${toolCards}${author}${more}</article></div>`;
  const extra = `<meta property="article:published_time" content="${esc(a.published_at)}"><meta property="article:modified_time" content="${esc(a.updated_at || a.published_at)}">${a.category ? `<meta property="article:section" content="${esc(a.category.name)}">` : ''}${a.author ? `<meta property="article:author" content="${esc(a.author.name)}">` : ''}${seo.ld.map(ldTag).join('')}`;
  return { body, title: seo.title, description: seo.description, canonical: seo.canonical, robots: seo.robots, image: seo.image, imageAlt: seo.imageAlt, ogTitle: seo.ogTitle, ogDescription: seo.ogDescription, extraHead: extra, ogType: 'article', current: '/blog/' };
}

export function renderNotFound() {
  return { body: `<div class="container"><div class="page-head" style="text-align:center;padding:4rem 0"><h1>Article not found</h1><p class="lead" style="margin:0 auto 1.5rem">This article does not exist or is not published.</p><div class="actions" style="justify-content:center"><a class="btn btn-primary" href="/blog/">Back to the blog</a><a class="btn btn-secondary" href="/tools/">Browse all tools</a></div></div></div>`, title: 'Article not found', description: 'This article does not exist or is not published.', canonical: '', robots: 'noindex,nofollow', extraHead: '', ogType: 'website', current: '/blog/' };
}
