// Article SEO helpers shared by the server renderer and the admin editor.
import { htmlToText } from './sanitize.js';

export const wordCount = (html) => { const t = htmlToText(html); return t ? t.split(/\s+/).length : 0; };
export const readingMinutes = (words) => Math.max(1, Math.round(words / 200));
export const truncate = (s, n) => { s = String(s || '').replace(/\s+/g, ' ').trim(); if (s.length <= n) return s; const cut = s.slice(0, n - 1); return cut.slice(0, cut.lastIndexOf(' ') > n * 0.6 ? cut.lastIndexOf(' ') : cut.length).replace(/[\s,;:.-]+$/, '') + '…'; };
export const iso = (d) => new Date(d).toISOString();

/** Everything the page <head> and JSON-LD need. `a` is an article row joined with author/category/tags/image. */
export function buildArticleSeo(a, { origin, siteName, logoUrl, defaultImage }) {
  const abs = (p) => (/^https?:\/\//i.test(p) ? p : origin.replace(/\/$/, '') + p);
  const url = abs(`/blog/${a.slug}/`);
  const title = (a.seo_title || a.title || '').trim();
  const description = (a.meta_description || a.excerpt || truncate(htmlToText(a.content_html), 155)).trim();
  const canonical = a.canonical_url ? a.canonical_url : url;
  const image = a.image_url ? abs(a.image_url) : abs(defaultImage);
  const robots = a.robots_index === 0 || a.robots_index === false ? 'noindex,nofollow' : 'index,follow,max-image-preview:large';
  const ogTitle = (a.og_title || title).trim(); const ogDescription = (a.og_description || description).trim();
  const crumbs = [{ name: 'Home', url: abs('/') }, { name: 'Blog', url: abs('/blog/') }, { name: a.title, url }];
  const ld = [{
    '@context': 'https://schema.org', '@type': 'BlogPosting', headline: truncate(a.title, 110), description, mainEntityOfPage: { '@type': 'WebPage', '@id': canonical },
    datePublished: a.published_at, dateModified: a.updated_at || a.published_at, ...(a.image_url ? { image: [image] } : {}), url: canonical, inLanguage: 'en',
    ...(a.word_count ? { wordCount: a.word_count } : {}), ...(a.focus_keyword ? { keywords: [a.focus_keyword, ...(a.tags || []).map((t) => t.name)].join(', ') } : (a.tags?.length ? { keywords: a.tags.map((t) => t.name).join(', ') } : {})),
    ...(a.category ? { articleSection: a.category.name } : {}),
    author: a.author ? { '@type': 'Person', name: a.author.name, ...(a.author.website ? { url: a.author.website } : {}) } : { '@type': 'Organization', name: siteName },
    publisher: { '@type': 'Organization', name: siteName, url: abs('/'), logo: { '@type': 'ImageObject', url: abs(logoUrl) } },
  }, { '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: crumbs.map((c, i) => ({ '@type': 'ListItem', position: i + 1, name: c.name, item: c.url })) }];
  return { title, description, canonical, url, image, imageAlt: a.image_alt || '', robots, ogTitle, ogDescription, ld, crumbs };
}

/** Editor hints: non-blocking checklist. */
export function seoChecks(a) {
  const text = htmlToText(a.content_html || ''); const words = text ? text.split(/\s+/).length : 0;
  const title = (a.seo_title || a.title || ''); const desc = a.meta_description || '';
  const kw = (a.focus_keyword || '').trim().toLowerCase(); const has = (s) => !!kw && String(s || '').toLowerCase().includes(kw);
  const firstPara = (text.split('\n')[0] || '');
  const internal = (String(a.content_html || '').match(/href="\/(?!\/)/g) || []).length;
  return [
    { id: 'title', ok: title.length >= 30 && title.length <= 60, msg: `SEO title length ${title.length} (aim for 30–60 characters)` },
    { id: 'desc', ok: desc.length >= 70 && desc.length <= 160, msg: `Meta description length ${desc.length} (aim for 70–160 characters)` },
    { id: 'kw', ok: !!kw, msg: kw ? 'Focus keyword set' : 'Add a focus keyword' },
    ...(kw ? [{ id: 'kw-title', ok: has(title), msg: 'Focus keyword appears in the SEO title' }, { id: 'kw-desc', ok: has(desc), msg: 'Focus keyword appears in the meta description' }, { id: 'kw-slug', ok: String(a.slug || '').includes(kw.replace(/\s+/g, '-')), msg: 'Focus keyword appears in the URL slug' }, { id: 'kw-intro', ok: has(firstPara), msg: 'Focus keyword appears in the first paragraph' }] : []),
    { id: 'img', ok: !!a.featured_media_id || !!a.image_url, msg: a.featured_media_id || a.image_url ? 'Featured image set' : 'Add a featured image' },
    { id: 'alt', ok: !(a.featured_media_id || a.image_url) || !!(a.image_alt || '').trim(), msg: 'Featured image has alt text' },
    { id: 'links', ok: internal >= 1 || (a.related_tools || []).length >= 1, msg: 'Links to at least one page or tool on this site' },
    { id: 'len', ok: words >= 300, msg: `Article length ${words} words (aim for 300 or more)` },
  ];
}
