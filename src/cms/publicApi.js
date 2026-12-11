// External REST API (/api/v1/*) for SEO and content-writing platforms. Bearer-token authentication with scopes, validation and rate limiting.
// Platform independent: plain JSON over HTTPS. Documented in docs/CMS-API.md.
import * as S from './store.js';
import * as V from './service.js';
import { authenticateApiKey } from './auth.js';
import { json, errorJson, readJson, intParam } from './http.js';
import { getSiteData, originOf } from './site-data.js';

const m = (pattern, path) => { const r = new RegExp('^' + pattern.replace(/:id/g, '(\\d+)').replace(/:slug/g, '([a-z0-9-]+)') + '/?$').exec(path); return r ? r.slice(1) : null; };
const SEO_FIELDS = ['seo_title', 'meta_description', 'focus_keyword', 'canonical_url', 'og_title', 'og_description', 'robots_index', 'image_alt', 'slug'];
const pub = (a, origin) => ({ id: a.id, slug: a.slug, url: `${origin}/blog/${a.slug}/`, title: a.title, excerpt: a.excerpt, content_html: a.content_html, published_at: a.published_at, updated_at: a.updated_at, author: a.author && { name: a.author.name }, category: a.category && { name: a.category.name, slug: a.category.slug }, tags: a.tags.map((t) => t.name), image_url: a.image_url ? origin + a.image_url : '', image_alt: a.image_alt, seo: { title: a.seo_title, description: a.meta_description, focus_keyword: a.focus_keyword, canonical_url: a.canonical_url, robots_index: !!a.robots_index } });
const full = (a, origin) => ({ ...pub(a, origin), status: a.status, content_md: a.content_md, related_tools: a.related_tools, featured_media_id: a.featured_media_id, author_id: a.author_id, category_id: a.category_id, created_at: a.created_at, source: a.source });
const deny = (key, scope) => (key.scopes.includes(scope) ? null : errorJson(403, `This API key lacks the “${scope}” scope`));

export async function handlePublicApi(request, env) {
  const auth = await authenticateApiKey(request, env);
  if (!auth.ok) return errorJson(auth.status, auth.error, undefined, auth.retryAfter ? { 'Retry-After': String(auth.retryAfter) } : {});
  const { key } = auth; const url = new URL(request.url); const path = url.pathname.replace(/^\/api\/v1/, '') || '/'; const method = request.method.toUpperCase(); const actor = `api:${key.name}`;
  try {
    const site = await getSiteData(env, request).catch(() => ({ tools: [], domain: 'https://example.invalid' })); const origin = originOf(env, site);
    const origins = [origin]; const toolSlugs = new Set((site.tools || []).map((t) => t.slug)); const canPublish = key.scopes.includes('articles:publish'); let p, d;
    if (path === '/articles' && method === 'GET') {
      if ((d = deny(key, 'articles:read'))) return d;
      const s = url.searchParams; const r = await S.listArticles(env.DB, { publicOnly: true, q: (s.get('q') || '').slice(0, 80), page: intParam(s.get('page'), 1), perPage: intParam(s.get('per_page'), 20, 1, 50) });
      return json({ items: r.items.map((a) => pub(a, origin)), total: r.total, page: r.page, pages: r.pages });
    }
    if ((p = m('/articles/by-slug/:slug', path)) && method === 'GET') {
      if ((d = deny(key, 'articles:read'))) return d; const a = await S.getArticleBySlug(env.DB, p[0], { publicOnly: true }); return a ? json(pub(a, origin)) : errorJson(404, 'Article not found');
    }
    if (path === '/articles' && method === 'POST') {
      if ((d = deny(key, 'articles:write'))) return d; const b = await readJson(request); if (b.error) return errorJson(400, b.error);
      return json(full(await V.createArticle(env.DB, b.value, { origins, toolSlugs, source: 'api', actor, allowPublish: canPublish }), origin), 201);
    }
    if ((p = m('/articles/:id', path))) {
      const id = Number(p[0]);
      if (method === 'GET') { if ((d = deny(key, 'articles:write'))) return d; const a = await S.getArticleById(env.DB, id); return a ? json(full(a, origin)) : errorJson(404, 'Article not found'); }
      if (method === 'PUT' || method === 'PATCH') { if ((d = deny(key, 'articles:write'))) return d; const b = await readJson(request); if (b.error) return errorJson(400, b.error); return json(full(await V.updateArticle(env.DB, id, b.value, { origins, toolSlugs, actor, allowPublish: canPublish }), origin)); }
    }
    if ((p = m('/articles/:id/seo', path)) && (method === 'PUT' || method === 'PATCH')) {
      if ((d = deny(key, 'articles:write'))) return d; const b = await readJson(request); if (b.error) return errorJson(400, b.error);
      const body = Object.fromEntries(Object.entries(b.value || {}).filter(([k]) => SEO_FIELDS.includes(k)));
      if (!Object.keys(body).length) return errorJson(422, 'No SEO fields supplied', [`Allowed: ${SEO_FIELDS.join(', ')}`]);
      return json(full(await V.updateArticle(env.DB, Number(p[0]), body, { origins, toolSlugs, actor, allowPublish: canPublish }), origin));
    }
    if ((p = m('/articles/:id/publish', path)) && method === 'POST') { if ((d = deny(key, 'articles:publish'))) return d; const b = await readJson(request); return json(full(await V.setPublished(env.DB, Number(p[0]), true, { at: b.value?.at, actor }), origin)); }
    if ((p = m('/articles/:id/unpublish', path)) && method === 'POST') { if ((d = deny(key, 'articles:publish'))) return d; return json(full(await V.setPublished(env.DB, Number(p[0]), false, { actor }), origin)); }
    if (path === '/media' && method === 'POST') {
      if ((d = deny(key, 'media:write'))) return d;
      if (Number(request.headers.get('Content-Length') || 0) > V.MAX_IMAGE_BYTES * 1.5 + 200000) return errorJson(413, 'Image is too large');
      let bytes, filename, alt;
      if (/^multipart\/form-data/i.test(request.headers.get('Content-Type') || '')) { const fd = await request.formData(); const f = fd.get('file'); if (!f || typeof f === 'string') return errorJson(422, 'Missing file field'); bytes = new Uint8Array(await f.arrayBuffer()); filename = f.name; alt = String(fd.get('alt') || ''); }
      else { const b = await readJson(request, V.MAX_IMAGE_BYTES * 1.5 + 200000); if (b.error) return errorJson(400, b.error); if (typeof b.value.data_base64 !== 'string') return errorJson(422, 'Provide data_base64 or a multipart file'); try { bytes = Uint8Array.from(atob(b.value.data_base64), (c) => c.charCodeAt(0)); } catch { return errorJson(422, 'data_base64 is not valid base64'); } filename = String(b.value.filename || 'image'); alt = String(b.value.alt || ''); }
      const mdi = await V.saveImage(env, { bytes, filename, alt }, { actor }); return json({ ...mdi, url: origin + mdi.url }, 201);
    }
    if (path === '/categories' && method === 'GET') { if ((d = deny(key, 'articles:read'))) return d; return json({ items: (await S.listCategories(env.DB, { publicOnly: true })).map(({ id, name, slug }) => ({ id, name, slug })) }); }
    return errorJson(404, 'Not found');
  } catch (e) {
    if (e instanceof V.HttpError) return errorJson(e.status, e.message, e.details);
    if (/UNIQUE constraint/i.test(String(e?.message))) return errorJson(409, 'Conflict: a unique value is already used');
    return errorJson(500, 'Unexpected server error');
  }
}
