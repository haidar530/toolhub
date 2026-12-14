// Admin REST API (/api/admin/*). Every request is authenticated server-side (Cloudflare Access JWT + ADMIN_EMAILS) and CSRF-checked.
import * as S from './store.js';
import * as V from './service.js';
import { ensureSchema } from './schema.js';
import { authenticateAdmin, csrfCheck, accessConfigured, adminAuthMode } from './auth.js';
import { json, errorJson, readJson, intParam } from './http.js';
import { slugify, isValidSlug } from './slug.js';
import { getSiteData, originOf } from './site-data.js';
import { renderArticle, fillShell, fullTitle } from './render.js';
import { htmlToText } from './sanitize.js';
import * as B from './backup.js';
import { handleAdminSettings } from './settings.js';

const m = (pattern, path) => { const r = new RegExp('^' + pattern.replace(/:id/g, '(\\d+)') + '/?$').exec(path); return r ? r.slice(1) : null; };
const need = (env) => { if (!env.DB) throw new V.HttpError(503, 'The database is not connected yet. Follow the setup guide (ADMIN-SETUP.md), then press “Set up database”.'); };

export async function handleAdminApi(request, env, deps = {}) {
  const auth = await authenticateAdmin(request, env, deps);
  if (!auth.ok) return errorJson(auth.status, auth.error);
  if (!(await csrfCheck(request, auth))) return errorJson(403, 'Cross-site request blocked');
  const url = new URL(request.url); const path = url.pathname.replace(/^\/api\/admin/, '') || '/'; const method = request.method.toUpperCase(); const actor = auth.email;
  try { return await route({ request, env, url, path, method, actor, deps }); } catch (e) {
    if (e instanceof V.HttpError) return errorJson(e.status, e.message, e.details);
    if (/no such table/i.test(String(e?.message))) return errorJson(409, 'The database tables do not exist yet. Open Settings and press “Set up database”.', undefined);
    if (/UNIQUE constraint/i.test(String(e?.message))) return errorJson(409, 'That name or slug is already used');
    return errorJson(500, 'Unexpected server error');
  }
}

async function route({ request, env, url, path, method, actor, deps }) {
  const site = await getSiteData(env, request).catch(() => ({ tools: [], name: 'ToolHubs24', domain: '' }));
  const origins = [originOf(env, site)];
  const toolSlugs = new Set((site.tools || []).map((t) => t.slug));
  let p;
  if (path === '/me' && method === 'GET') return json({ email: actor });
  if (path === '/status' && method === 'GET') {
    let schema = false; if (env.DB) { try { await env.DB.prepare('SELECT 1 FROM articles LIMIT 1').first(); schema = true; } catch { schema = false; } }
    return json({ access: accessConfigured(env) || adminAuthMode(env) === 'password', authMode: adminAuthMode(env), database: !!env.DB, schema, storage: env.MEDIA ? 'r2' : env.DB ? 'd1' : 'none', siteUrl: originOf(env, site), apiRateLimit: Number(env.API_RATE_LIMIT_PER_MINUTE) || 60 });
  }
  if (path === '/setup' && method === 'POST') { need(env); await ensureSchema(env.DB); await S.audit(env.DB, actor, 'setup'); return json({ ok: true }); }
  if (path === '/tools' && method === 'GET') return json({ tools: (site.tools || []).map(({ slug, name, url: u, category }) => ({ slug, name, url: u, category })) });
  need(env);
  if (path === '/dashboard' && method === 'GET') {
    const recent = await S.listArticles(env.DB, { status: 'all', perPage: 6, light: true });
    return json({ stats: await S.dashboardStats(env.DB), recent: recent.items, audit: await S.recentAudit(env.DB) });
  }
  // ---- website settings (brand, logo, SEO defaults) and publishing them to every page
  { const r = await handleAdminSettings({ path, method, request, env, actor, deps, readJson, audit: S.audit }); if (r) return r; }
  // ---- articles
  if (path === '/articles' && method === 'GET') {
    const s = url.searchParams;
    const r = await S.listArticles(env.DB, { status: s.get('status') || 'all', q: (s.get('q') || '').slice(0, 80), categoryId: intParam(s.get('category'), 0, 0, 1e9) || undefined, authorId: intParam(s.get('author'), 0, 0, 1e9) || undefined, tagSlug: s.get('tag') || undefined, page: intParam(s.get('page'), 1), perPage: intParam(s.get('perPage'), 20, 1, 100), light: true });
    return json(r);
  }
  if (path === '/articles' && method === 'POST') { const b = await readJson(request); if (b.error) return errorJson(400, b.error); return json(await V.createArticle(env.DB, b.value, { origins, toolSlugs, actor }), 201); }
  if ((p = m('/articles/:id', path))) {
    const id = Number(p[0]);
    if (method === 'GET') { const a = await S.getArticleById(env.DB, id); return a ? json(a) : errorJson(404, 'Article not found'); }
    if (method === 'PUT' || method === 'PATCH') { const b = await readJson(request); if (b.error) return errorJson(400, b.error); return json(await V.updateArticle(env.DB, id, b.value, { origins, toolSlugs, actor })); }
    if (method === 'DELETE') { if (!(await S.getArticleById(env.DB, id))) return errorJson(404, 'Article not found'); await S.deleteArticle(env.DB, id); await S.audit(env.DB, actor, 'article.delete', `#${id}`); return json({ ok: true }); }
  }
  if ((p = m('/articles/:id/publish', path)) && method === 'POST') { const b = await readJson(request); return json(await V.setPublished(env.DB, Number(p[0]), true, { at: b.value?.at, actor })); }
  if ((p = m('/articles/:id/unpublish', path)) && method === 'POST') return json(await V.setPublished(env.DB, Number(p[0]), false, { actor }));
  if ((p = m('/articles/:id/preview', path)) && method === 'GET') {
    const a = await S.getArticleById(env.DB, Number(p[0])); if (!a) return errorJson(404, 'Article not found');
    const origin = originOf(env, site); const now = new Date().toISOString();
    const r = renderArticle({ origin, site, article: { ...a, published_at: a.published_at || now, updated_at: a.updated_at || now }, related: [], tools: (a.related_tools || []).map((s) => site.tools.find((t) => t.slug === s)).filter(Boolean) });
    const banner = `<p class="status warn" role="status"><strong>Preview.</strong> ${a.status === 'published' && a.published_at <= now ? 'This article is live.' : a.status === 'published' ? 'This article is scheduled and not public yet.' : 'This is a draft and is not public.'} Only signed-in administrators can see this page.</p>`;
    const out = fillShell(site.shell, { title: fullTitle(site, 'Preview: ' + r.title), description: r.description, canonical: r.canonical, image: r.image, imageAlt: r.imageAlt, ogType: 'article', robots: 'noindex,nofollow', extraHead: '', body: r.body.replace('<div class="container">', `<div class="container">${banner}`) });
    return new Response(out, { headers: { ...(site.responseHeaders || {}), 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex, nofollow', 'X-Content-Type-Options': 'nosniff' } });
  }
  if ((p = m('/articles/:id/export', path)) && method === 'GET') {
    const a = await S.getArticleById(env.DB, Number(p[0])); if (!a) return errorJson(404, 'Article not found');
    const fmt = url.searchParams.get('format') === 'html' ? 'html' : 'md';
    const fm = ['---', `title: ${JSON.stringify(a.title)}`, `slug: ${a.slug}`, `description: ${JSON.stringify(a.meta_description)}`, `keyword: ${JSON.stringify(a.focus_keyword)}`, `tags: [${a.tags.map((t) => JSON.stringify(t.name)).join(', ')}]`, ...(a.category ? [`category: ${JSON.stringify(a.category.name)}`] : []), '---', ''].join('\n');
    const body = fmt === 'md' ? fm + (a.content_md || htmlToText(a.content_html)) + '\n' : `<h1>${a.title.replace(/</g, '&lt;')}</h1>\n${a.content_html}\n`;
    return new Response(body, { headers: { 'Content-Type': fmt === 'md' ? 'text/markdown; charset=utf-8' : 'text/html; charset=utf-8', 'Content-Disposition': `attachment; filename="${a.slug}.${fmt}"`, 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', 'Content-Security-Policy': "default-src 'none'; sandbox" } });
  }
  if (path === '/import' && method === 'POST') {
    const b = await readJson(request); if (b.error) return errorJson(400, b.error);
    const r = V.importContent({ format: b.value.format === 'html' ? 'html' : 'markdown', text: b.value.text }, origins);
    if (!b.value.save) return json(r);
    const input = { title: b.value.title || r.title || 'Untitled', content_html: r.content_html, content_md: r.content_md || '', ...r.meta };
    if (r.meta.category_name) { const slug = slugify(r.meta.category_name); const ex = await S.getCategoryBySlug(env.DB, slug); input.category_id = ex ? ex.id : await S.saveCategory(env.DB, 0, { name: r.meta.category_name.slice(0, 60), slug }); delete input.category_name; }
    delete input.category_name; input.status = 'draft';
    return json(await V.createArticle(env.DB, input, { origins, toolSlugs, actor, source: 'import' }), 201);
  }
  // ---- media
  if (path === '/media' && method === 'GET') return json(await S.listMedia(env.DB, { q: (url.searchParams.get('q') || '').slice(0, 80), page: intParam(url.searchParams.get('page'), 1), perPage: 40 }));
  if (path === '/media' && method === 'POST') {
    if (Number(request.headers.get('Content-Length') || 0) > V.MAX_IMAGE_BYTES + 200000) return errorJson(413, 'Image is too large');
    if (!/^multipart\/form-data/i.test(request.headers.get('Content-Type') || '')) return errorJson(400, 'Send the image as multipart/form-data');
    const fd = await request.formData(); const f = fd.get('file'); if (!f || typeof f === 'string') return errorJson(422, 'Choose an image file');
    return json(await V.saveImage(env, { bytes: new Uint8Array(await f.arrayBuffer()), filename: f.name, alt: String(fd.get('alt') || '') }, { actor }), 201);
  }
  if ((p = m('/media/:id', path))) {
    const id = Number(p[0]); const row = await S.getMedia(env.DB, id); if (!row) return errorJson(404, 'Image not found');
    if (method === 'PUT') { const b = await readJson(request); if (b.error) return errorJson(400, b.error); await S.updateMediaAlt(env.DB, id, String(b.value.alt || '').slice(0, 200)); return json({ ...(await S.getMedia(env.DB, id)), url: `/media/${row.r2_key}` }); }
    if (method === 'DELETE') { if (await S.mediaInUse(env.DB, id)) return errorJson(409, 'This image is used by an article or author. Remove it there first.'); await env.MEDIA?.delete(row.r2_key); await S.deleteMediaData(env.DB, row.r2_key); await S.deleteMediaRow(env.DB, id); await S.audit(env.DB, actor, 'media.delete', `#${id}`); return json({ ok: true }); }
  }
  // ---- authors, categories, tags
  if (path === '/authors' && method === 'GET') return json({ items: await S.listAuthors(env.DB) });
  if (path === '/categories' && method === 'GET') return json({ items: await S.listCategories(env.DB) });
  if (path === '/tags' && method === 'GET') return json({ items: await S.listTags(env.DB) });
  const entity = (kind) => ({ authors: ['author', S.saveAuthor, S.deleteAuthor], categories: ['category', S.saveCategory, S.deleteCategory] })[kind];
  for (const kind of ['authors', 'categories']) {
    const [label, save, del] = entity(kind);
    const parse = (b) => {
      const name = String(b.name || '').trim(); if (!name || name.length > 80) throw new V.HttpError(422, `${label} name is required (80 characters maximum)`);
      const slug = String(b.slug || '').trim() || slugify(name, 60); if (!isValidSlug(slug) && !/^[a-z0-9]+(-[a-z0-9]+)*$/.test(slug)) throw new V.HttpError(422, 'Slug may contain lowercase letters, numbers and hyphens');
      const extra = kind === 'authors' ? { bio: String(b.bio || '').slice(0, 600), website: /^https?:\/\/\S{1,200}$/.test(String(b.website || '')) ? String(b.website) : '' } : { description: String(b.description || '').slice(0, 300) };
      return { name, slug, ...extra };
    };
    if (path === `/${kind}` && method === 'POST') { const b = await readJson(request); if (b.error) return errorJson(400, b.error); const id = await save(env.DB, 0, parse(b.value)); await S.audit(env.DB, actor, `${label}.create`, `#${id}`); return json({ id }, 201); }
    if ((p = m(`/${kind}/:id`, path))) {
      if (method === 'PUT') { const b = await readJson(request); if (b.error) return errorJson(400, b.error); await save(env.DB, Number(p[0]), parse(b.value)); return json({ ok: true }); }
      if (method === 'DELETE') { await del(env.DB, Number(p[0])); await S.audit(env.DB, actor, `${label}.delete`, `#${p[0]}`); return json({ ok: true }); }
    }
  }
  // ---- API keys, backup
  if (path === '/api-keys' && method === 'GET') return json({ items: await S.listApiKeys(env.DB), scopes: V.SCOPES });
  if (path === '/api-keys' && method === 'POST') { const b = await readJson(request); if (b.error) return errorJson(400, b.error); return json(await V.createApiKey(env.DB, b.value, actor), 201); }
  if ((p = m('/api-keys/:id', path)) && method === 'DELETE') { await S.revokeApiKey(env.DB, Number(p[0])); await S.audit(env.DB, actor, 'apikey.revoke', `#${p[0]}`); return json({ ok: true }); }
  if (path === '/export' && method === 'GET') {
    await S.audit(env.DB, actor, 'export');
    return new Response(JSON.stringify(await B.buildBackup(env.DB), null, 2), { headers: { 'Content-Type': 'application/json; charset=utf-8', 'Content-Disposition': `attachment; filename="toolhub-cms-backup-${new Date().toISOString().slice(0, 10)}.json"`, 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex', 'X-Content-Type-Options': 'nosniff' } });
  }
  // ---- restore (admin only; preview first, then apply with an automatic safety backup)
  if (path === '/restore/preview' && method === 'POST') {
    const b = await readJson(request, B.LIMITS.bodyBytes); if (b.error) return errorJson(400, b.error);
    const parsed = B.parseBackup(b.value?.backup, { origins, toolSlugs: toolSlugs.size ? toolSlugs : undefined });
    if (!parsed.data) return json({ ok: false, errors: parsed.errors, warnings: parsed.warnings });
    const plan = await B.planRestore(env.DB, env, parsed.data);
    return json({ ok: true, errors: [], warnings: parsed.warnings, exported_at: parsed.data.exported_at, version: parsed.data.version, ...B.publicPlan(plan) });
  }
  if (path === '/restore' && method === 'POST') {
    const b = await readJson(request, B.LIMITS.bodyBytes); if (b.error) return errorJson(400, b.error);
    return json(await B.restoreBackup(env.DB, env, b.value?.backup, { conflict: b.value?.conflict || 'skip', confirmOverwrite: b.value?.confirm_overwrite === true, actor, origins, toolSlugs: toolSlugs.size ? toolSlugs : undefined }));
  }
  if (path === '/backups' && method === 'GET') return json({ items: await B.listStoredBackups(env.DB), keep: B.LIMITS.keep });
  if (path === '/backups' && method === 'POST') { const r = await B.storeBackup(env.DB, { reason: 'manual', actor }); await S.audit(env.DB, actor, 'backup.create', `#${r.id}`); return json(r, 201); }
  if ((p = m('/backups/:id', path)) && method === 'GET') {
    const body = await B.readStoredBackup(env.DB, Number(p[0])); if (body === null) return errorJson(404, 'Backup not found');
    await S.audit(env.DB, actor, 'backup.download', `#${p[0]}`);
    return new Response(body, { headers: { 'Content-Type': 'application/json; charset=utf-8', 'Content-Disposition': `attachment; filename="toolhub-cms-stored-backup-${p[0]}.json"`, 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex', 'X-Content-Type-Options': 'nosniff' } });
  }
  return errorJson(404, 'Not found');
}

/** Gate for the static /admin/ pages. Returns a Response to send instead, or null when the visitor may continue. */
export async function adminGate(request, env, deps) {
  const a = await authenticateAdmin(request, env, deps);
  if (a.ok) return null;
  if (a.status === 401 && adminAuthMode(env) === 'password' && ['GET', 'HEAD'].includes(request.method)) { const u = new URL(request.url); return new Response(null, { status: 303, headers: { Location: `/admin-login/?next=${encodeURIComponent(u.pathname + u.search)}`, 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex, nofollow' } }); }
  const msg = a.status === 503 ? 'Admin access is not configured yet. See ADMIN-SETUP.md.' : a.status === 403 ? 'Access denied.' : 'Sign-in required.';
  return new Response(`<!doctype html><meta charset="utf-8"><meta name="robots" content="noindex,nofollow"><title>${msg}</title><p>${msg}</p>`, { status: a.status === 503 ? 503 : a.status === 403 ? 403 : 401, headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex, nofollow' } });
}
