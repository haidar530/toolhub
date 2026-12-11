// Database access (Cloudflare D1). All values are bound parameters: no SQL is built from user input except fixed column names.
import { slugify } from './slug.js';

const nowIso = () => new Date().toISOString();
const likeEsc = (s) => '%' + String(s).replace(/[\\%_]/g, (c) => '\\' + c) + '%';
const parseTools = (v) => { try { const a = JSON.parse(v || '[]'); return Array.isArray(a) ? a : []; } catch { return []; } };

const ARTICLE_SELECT = `SELECT a.*, au.name AS author_name, au.slug AS author_slug, au.bio AS author_bio, au.website AS author_website,
  c.name AS category_name, c.slug AS category_slug, m.r2_key AS image_key, m.mime AS image_mime
  FROM articles a LEFT JOIN authors au ON au.id = a.author_id LEFT JOIN categories c ON c.id = a.category_id LEFT JOIN media m ON m.id = a.featured_media_id`;

function shape(r, tags = []) {
  if (!r) return null;
  const { author_name, author_slug, author_bio, author_website, category_name, category_slug, image_key, image_mime, ...a } = r;
  return {
    ...a, robots_index: a.robots_index ? 1 : 0, related_tools: parseTools(a.related_tools),
    author: a.author_id && author_name ? { id: a.author_id, name: author_name, slug: author_slug, bio: author_bio, website: author_website } : null,
    category: a.category_id && category_name ? { id: a.category_id, name: category_name, slug: category_slug } : null,
    image_url: image_key ? `/media/${image_key}` : '', image_mime: image_mime || '', tags,
  };
}
async function withTags(db, rows) {
  if (!rows.length) return [];
  const ids = rows.map((r) => r.id); const map = new Map(ids.map((i) => [i, []]));
  const { results } = await db.prepare(`SELECT at.article_id, t.id, t.name, t.slug FROM article_tags at JOIN tags t ON t.id = at.tag_id WHERE at.article_id IN (${ids.map(() => '?').join(',')}) ORDER BY t.name`).bind(...ids).all();
  for (const t of results) map.get(t.article_id)?.push({ id: t.id, name: t.name, slug: t.slug });
  return rows.map((r) => shape(r, map.get(r.id)));
}
const PUBLIC = `a.status = 'published' AND a.published_at IS NOT NULL AND a.published_at <= ?`;

/** Article lists. opts: { publicOnly, status ('draft'|'published'|'scheduled'|'all'), q, categorySlug, tagSlug, authorId, page, perPage, light } */
export async function listArticles(db, opts = {}) {
  const now = opts.now || nowIso(); const where = []; const args = [];
  if (opts.publicOnly) { where.push(PUBLIC); args.push(now); }
  else if (opts.status === 'draft') where.push(`a.status = 'draft'`);
  else if (opts.status === 'published') { where.push(`a.status = 'published' AND a.published_at <= ?`); args.push(now); }
  else if (opts.status === 'scheduled') { where.push(`a.status = 'published' AND a.published_at > ?`); args.push(now); }
  if (opts.q) { const l = likeEsc(opts.q); where.push(`(a.title LIKE ? ESCAPE '\\' OR a.excerpt LIKE ? ESCAPE '\\' OR a.slug LIKE ? ESCAPE '\\' OR a.content_html LIKE ? ESCAPE '\\')`); args.push(l, l, l, l); }
  if (opts.categorySlug) { where.push(`c.slug = ?`); args.push(opts.categorySlug); }
  if (opts.categoryId) { where.push(`a.category_id = ?`); args.push(opts.categoryId); }
  if (opts.authorId) { where.push(`a.author_id = ?`); args.push(opts.authorId); }
  if (opts.tagSlug) { where.push(`a.id IN (SELECT at.article_id FROM article_tags at JOIN tags t ON t.id = at.tag_id WHERE t.slug = ?)`); args.push(opts.tagSlug); }
  const W = where.length ? ' WHERE ' + where.join(' AND ') : '';
  const perPage = Math.min(Math.max(opts.perPage || 10, 1), 100); const page = Math.max(opts.page || 1, 1);
  const total = (await db.prepare(`SELECT COUNT(*) AS n FROM articles a LEFT JOIN categories c ON c.id = a.category_id${W}`).bind(...args).first()).n;
  const order = opts.publicOnly || opts.status === 'published' ? 'a.published_at DESC, a.id DESC' : 'a.updated_at DESC, a.id DESC';
  const { results } = await db.prepare(`${ARTICLE_SELECT}${W} ORDER BY ${order} LIMIT ? OFFSET ?`).bind(...args, perPage, (page - 1) * perPage).all();
  const items = await withTags(db, results);
  if (opts.light) for (const i of items) { delete i.content_html; delete i.content_md; }
  return { items, total, page, perPage, pages: Math.max(1, Math.ceil(total / perPage)) };
}
export async function getArticleById(db, id) { const r = await db.prepare(`${ARTICLE_SELECT} WHERE a.id = ?`).bind(id).first(); return r ? (await withTags(db, [r]))[0] : null; }
export async function getArticleBySlug(db, slug, { publicOnly = false, now = nowIso() } = {}) {
  const r = await db.prepare(`${ARTICLE_SELECT} WHERE a.slug = ?${publicOnly ? ` AND ${PUBLIC}` : ''}`).bind(...(publicOnly ? [slug, now] : [slug])).first();
  return r ? (await withTags(db, [r]))[0] : null;
}
export async function findRedirectSlug(db, slug, now = nowIso()) {
  const r = await db.prepare(`SELECT a.slug FROM slug_history h JOIN articles a ON a.id = h.article_id WHERE h.slug = ? AND ${PUBLIC}`).bind(slug, now).first();
  return r?.slug || null;
}
export async function relatedArticles(db, article, limit = 3, now = nowIso()) {
  const { results } = await db.prepare(`${ARTICLE_SELECT} WHERE ${PUBLIC} AND a.id != ? ORDER BY
    (CASE WHEN a.category_id IS NOT NULL AND a.category_id = ? THEN 2 ELSE 0 END) + (SELECT COUNT(*) FROM article_tags x WHERE x.article_id = a.id AND x.tag_id IN (SELECT tag_id FROM article_tags WHERE article_id = ?)) DESC, a.published_at DESC LIMIT ?`)
    .bind(now, article.id, article.category_id ?? -1, article.id, limit).all();
  return withTags(db, results);
}

async function tagIds(db, names) {
  const ids = [];
  for (const name of names) {
    const slug = slugify(name, 60); if (!slug) continue;
    await db.prepare(`INSERT OR IGNORE INTO tags (name, slug) VALUES (?, ?)`).bind(name, slug).run();
    const t = await db.prepare(`SELECT id FROM tags WHERE slug = ?`).bind(slug).first(); ids.push(t.id);
  }
  return ids;
}
/** Is this slug free for the article (ignoring the article itself and its own history)? */
export async function slugTaken(db, slug, articleId = 0) {
  const a = await db.prepare(`SELECT id FROM articles WHERE slug = ? AND id != ?`).bind(slug, articleId).first();
  if (a) return true;
  const h = await db.prepare(`SELECT article_id FROM slug_history WHERE slug = ? AND article_id != ?`).bind(slug, articleId).first();
  return !!h;
}
export async function uniqueSlug(db, base, articleId = 0) { let s = base || 'article', n = 1; while (await slugTaken(db, s, articleId)) { n++; s = `${base}-${n}`.slice(0, 80); } return s; }

const FIELDS = ['slug', 'title', 'excerpt', 'content_html', 'content_md', 'status', 'published_at', 'author_id', 'category_id', 'featured_media_id', 'image_alt', 'seo_title', 'meta_description', 'focus_keyword', 'canonical_url', 'og_title', 'og_description', 'robots_index', 'word_count', 'source'];
export async function insertArticle(db, v) {
  const now = nowIso(); const cols = FIELDS.filter((f) => v[f] !== undefined);
  const r = await db.prepare(`INSERT INTO articles (${cols.join(',')}, related_tools, created_at, updated_at) VALUES (${cols.map(() => '?').join(',')}, ?, ?, ?)`).bind(...cols.map((c) => v[c]), JSON.stringify(v.related_tools || []), now, now).run();
  const id = r.meta.last_row_id; if (v.tags) await setTags(db, id, v.tags); return id;
}
export async function updateArticleRow(db, id, v) {
  const cols = FIELDS.filter((f) => v[f] !== undefined); const sets = cols.map((c) => `${c} = ?`); const args = cols.map((c) => v[c]);
  if (v.related_tools !== undefined) { sets.push('related_tools = ?'); args.push(JSON.stringify(v.related_tools)); }
  sets.push('updated_at = ?'); args.push(nowIso());
  await db.prepare(`UPDATE articles SET ${sets.join(', ')} WHERE id = ?`).bind(...args, id).run();
  if (v.tags) await setTags(db, id, v.tags);
}
async function setTags(db, id, names) {
  const ids = await tagIds(db, names);
  await db.batch([db.prepare(`DELETE FROM article_tags WHERE article_id = ?`).bind(id), ...ids.map((t) => db.prepare(`INSERT OR IGNORE INTO article_tags (article_id, tag_id) VALUES (?, ?)`).bind(id, t))]);
  await db.prepare(`DELETE FROM tags WHERE id NOT IN (SELECT tag_id FROM article_tags)`).run();
}
export async function addSlugHistory(db, slug, id) { await db.prepare(`INSERT OR REPLACE INTO slug_history (slug, article_id) VALUES (?, ?)`).bind(slug, id).run(); }
export async function dropSlugHistory(db, slug) { await db.prepare(`DELETE FROM slug_history WHERE slug = ?`).bind(slug).run(); }
export async function deleteArticle(db, id) {
  await db.batch([db.prepare(`DELETE FROM article_tags WHERE article_id = ?`).bind(id), db.prepare(`DELETE FROM slug_history WHERE article_id = ?`).bind(id), db.prepare(`DELETE FROM articles WHERE id = ?`).bind(id)]);
  await db.prepare(`DELETE FROM tags WHERE id NOT IN (SELECT tag_id FROM article_tags)`).run();
}

// ---- taxonomy, authors
export const listAuthors = async (db) => (await db.prepare(`SELECT a.*, (SELECT COUNT(*) FROM articles x WHERE x.author_id = a.id) AS article_count FROM authors a ORDER BY a.name`).all()).results;
export const getAuthor = (db, id) => db.prepare(`SELECT * FROM authors WHERE id = ?`).bind(id).first();
export const getAuthorBySlug = (db, slug) => db.prepare(`SELECT * FROM authors WHERE slug = ?`).bind(slug).first();
export async function saveAuthor(db, id, { name, slug, bio = '', website = '' }) {
  if (id) { await db.prepare(`UPDATE authors SET name = ?, slug = ?, bio = ?, website = ? WHERE id = ?`).bind(name, slug, bio, website, id).run(); return id; }
  return (await db.prepare(`INSERT INTO authors (name, slug, bio, website, created_at) VALUES (?, ?, ?, ?, ?)`).bind(name, slug, bio, website, nowIso()).run()).meta.last_row_id;
}
export async function deleteAuthor(db, id) { await db.batch([db.prepare(`UPDATE articles SET author_id = NULL WHERE author_id = ?`).bind(id), db.prepare(`DELETE FROM authors WHERE id = ?`).bind(id)]); }
export const listCategories = async (db, { publicOnly = false, now = nowIso() } = {}) => (await db.prepare(`SELECT c.*, (SELECT COUNT(*) FROM articles a WHERE a.category_id = c.id${publicOnly ? ` AND ${PUBLIC}` : ''}) AS article_count FROM categories c ORDER BY c.name`).bind(...(publicOnly ? [now] : [])).all()).results;
export const getCategory = (db, id) => db.prepare(`SELECT * FROM categories WHERE id = ?`).bind(id).first();
export const getCategoryBySlug = (db, slug) => db.prepare(`SELECT * FROM categories WHERE slug = ?`).bind(slug).first();
export async function saveCategory(db, id, { name, slug, description = '' }) {
  if (id) { await db.prepare(`UPDATE categories SET name = ?, slug = ?, description = ? WHERE id = ?`).bind(name, slug, description, id).run(); return id; }
  return (await db.prepare(`INSERT INTO categories (name, slug, description, created_at) VALUES (?, ?, ?, ?)`).bind(name, slug, description, nowIso()).run()).meta.last_row_id;
}
export async function deleteCategory(db, id) { await db.batch([db.prepare(`UPDATE articles SET category_id = NULL WHERE category_id = ?`).bind(id), db.prepare(`DELETE FROM categories WHERE id = ?`).bind(id)]); }
export const listTags = async (db, { publicOnly = false, now = nowIso() } = {}) => (await db.prepare(`SELECT t.*, (SELECT COUNT(*) FROM article_tags x JOIN articles a ON a.id = x.article_id WHERE x.tag_id = t.id${publicOnly ? ` AND ${PUBLIC}` : ''}) AS article_count FROM tags t ORDER BY t.name`).bind(...(publicOnly ? [now] : [])).all()).results;

// ---- media
export const listMedia = async (db, { q = '', page = 1, perPage = 40 } = {}) => {
  const args = []; let W = ''; if (q) { W = ` WHERE filename LIKE ? ESCAPE '\\' OR alt LIKE ? ESCAPE '\\'`; args.push(likeEsc(q), likeEsc(q)); }
  const total = (await db.prepare(`SELECT COUNT(*) AS n FROM media${W}`).bind(...args).first()).n;
  const { results } = await db.prepare(`SELECT * FROM media${W} ORDER BY id DESC LIMIT ? OFFSET ?`).bind(...args, perPage, (page - 1) * perPage).all();
  return { items: results.map((m) => ({ ...m, url: `/media/${m.r2_key}` })), total, page, perPage };
};
export const getMedia = (db, id) => db.prepare(`SELECT * FROM media WHERE id = ?`).bind(id).first();
export const insertMedia = async (db, m) => (await db.prepare(`INSERT INTO media (r2_key, filename, mime, size, alt, width, height, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`).bind(m.r2_key, m.filename, m.mime, m.size, m.alt || '', m.width ?? null, m.height ?? null, nowIso()).run()).meta.last_row_id;
export const updateMediaAlt = (db, id, alt) => db.prepare(`UPDATE media SET alt = ? WHERE id = ?`).bind(alt, id).run();
export async function mediaInUse(db, id) { return (await db.prepare(`SELECT COUNT(*) AS n FROM articles WHERE featured_media_id = ?`).bind(id).first()).n + (await db.prepare(`SELECT COUNT(*) AS n FROM authors WHERE avatar_media_id = ?`).bind(id).first()).n; }
export const deleteMediaRow = (db, id) => db.prepare(`DELETE FROM media WHERE id = ?`).bind(id).run();
export const putMediaData = (db, key, bytes) => db.prepare(`INSERT OR REPLACE INTO media_data (r2_key, data) VALUES (?, ?)`).bind(key, bytes).run();
export const getMediaData = async (db, key) => { const r = await db.prepare(`SELECT data FROM media_data WHERE r2_key = ?`).bind(key).first(); return r ? Uint8Array.from(r.data) : null; };
export const deleteMediaData = (db, key) => db.prepare(`DELETE FROM media_data WHERE r2_key = ?`).bind(key).run();

// ---- sitemap, stats, audit, export
export async function sitemapEntries(db, now = nowIso()) {
  const { results } = await db.prepare(`SELECT slug, updated_at, published_at FROM articles a WHERE ${PUBLIC} AND a.robots_index = 1 AND a.canonical_url = '' ORDER BY a.published_at DESC LIMIT 5000`).bind(now).all();
  return results;
}
export async function dashboardStats(db, now = nowIso()) {
  const q = async (sql, ...a) => (await db.prepare(sql).bind(...a).first()).n;
  return {
    published: await q(`SELECT COUNT(*) AS n FROM articles WHERE status = 'published' AND published_at <= ?`, now), drafts: await q(`SELECT COUNT(*) AS n FROM articles WHERE status = 'draft'`),
    scheduled: await q(`SELECT COUNT(*) AS n FROM articles WHERE status = 'published' AND published_at > ?`, now), media: await q(`SELECT COUNT(*) AS n FROM media`),
    authors: await q(`SELECT COUNT(*) AS n FROM authors`), categories: await q(`SELECT COUNT(*) AS n FROM categories`), apiKeys: await q(`SELECT COUNT(*) AS n FROM api_keys WHERE revoked_at IS NULL`),
  };
}
export const audit = (db, actor, action, target = '') => db.prepare(`INSERT INTO audit_log (at, actor, action, target) VALUES (?, ?, ?, ?)`).bind(nowIso(), String(actor).slice(0, 200), action, String(target).slice(0, 200)).run().catch(() => {});
export const recentAudit = async (db, n = 15) => (await db.prepare(`SELECT * FROM audit_log ORDER BY id DESC LIMIT ?`).bind(n).all()).results;
export async function exportAll(db) {
  const all = async (t, cols = '*') => (await db.prepare(`SELECT ${cols} FROM ${t}`).all()).results;
  return { format: 'toolhub-cms-backup', version: 1, exported_at: nowIso(), authors: await all('authors'), categories: await all('categories'), tags: await all('tags'), media: await all('media'), articles: await all('articles'), article_tags: await all('article_tags'), slug_history: await all('slug_history'),
    api_keys: await all('api_keys', 'id, name, prefix, scopes, created_at, last_used_at, revoked_at') /* key hashes are never exported */ };
}

// ---- API keys and rate limits
export const insertApiKey = async (db, k) => (await db.prepare(`INSERT INTO api_keys (name, prefix, key_hash, scopes, created_at, created_by) VALUES (?, ?, ?, ?, ?, ?)`).bind(k.name, k.prefix, k.hash, k.scopes.join(','), nowIso(), k.createdBy || '').run()).meta.last_row_id;
export const listApiKeys = async (db) => (await db.prepare(`SELECT id, name, prefix, scopes, created_at, created_by, last_used_at, revoked_at FROM api_keys ORDER BY id DESC`).all()).results.map((k) => ({ ...k, scopes: k.scopes.split(',').filter(Boolean) }));
export const findApiKeyByHash = (db, hash) => db.prepare(`SELECT id, name, prefix, scopes, revoked_at FROM api_keys WHERE key_hash = ?`).bind(hash).first();
export const touchApiKey = (db, id) => db.prepare(`UPDATE api_keys SET last_used_at = ? WHERE id = ?`).bind(nowIso(), id).run().catch(() => {});
export const revokeApiKey = (db, id) => db.prepare(`UPDATE api_keys SET revoked_at = ? WHERE id = ? AND revoked_at IS NULL`).bind(nowIso(), id).run();
/** Fixed-window counter. Returns the count after incrementing. */
export async function hitRateLimit(db, bucket, windowSeconds = 60, nowMs = Date.now()) {
  const w = Math.floor(nowMs / 1000 / windowSeconds);
  await db.prepare(`INSERT INTO rate_limits (bucket, window, count) VALUES (?, ?, 1) ON CONFLICT (bucket, window) DO UPDATE SET count = count + 1`).bind(bucket, w).run();
  const r = await db.prepare(`SELECT count FROM rate_limits WHERE bucket = ? AND window = ?`).bind(bucket, w).first();
  if (Math.random() < 0.02) await db.prepare(`DELETE FROM rate_limits WHERE window < ?`).bind(w - 5).run().catch(() => {});
  return r.count;
}
