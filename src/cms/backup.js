// JSON backup and restore. Backups are plain JSON. Restore is two-step (preview, then apply), validated, sanitised, atomic (one D1 batch),
// and always preceded by an automatic safety backup stored in D1. Media FILES are never part of the JSON (see ADMIN-SETUP.md).
import { exportAll } from './store.js';
import { cleanContent, HttpError } from './service.js';
import { validateArticleInput } from './validate.js';
import { wordCount } from './seo.js';

export const BACKUP_FORMAT = 'toolhub-cms-backup';
export const SUPPORTED_VERSIONS = [1, 2];
export const LIMITS = { articles: 200, authors: 100, categories: 100, tags: 1000, media: 2000, bodyBytes: 10_000_000, keep: 10 };
const KEY = /^\d{4}\/[a-f0-9]{24}-[a-z0-9-]{1,50}\.(png|jpg|gif|webp|avif)$/;
const MIMES = new Set(['image/png', 'image/jpeg', 'image/gif', 'image/webp', 'image/avif']);
const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const nowIso = () => new Date().toISOString();
const isObj = (v) => v && typeof v === 'object' && !Array.isArray(v);
const text = (v, max) => (typeof v === 'string' ? v.replace(/\0/g, '').trim().slice(0, max) : '');

/** The JSON document that is downloaded (and stored as a safety backup). */
export async function buildBackup(db) {
  const b = await exportAll(db);
  return { ...b, version: 2, schema_version: 2, media_files_included: false,
    note: 'Database content only. Image FILES are not inside this file: they stay in the R2 bucket (or the database fallback) and must be backed up separately. API keys are never exported.',
    counts: { articles: b.articles.length, authors: b.authors.length, categories: b.categories.length, tags: b.tags.length, media: b.media.length } };
}

/** Validate an uploaded backup and convert it to a normalised, sanitised structure. Never touches the database. */
export function parseBackup(raw, { origins = [], toolSlugs } = {}) {
  const errors = []; const warnings = []; const err = (m) => errors.push(m); const warn = (m) => warnings.push(m);
  if (!isObj(raw)) return { errors: ['The file is not a ToolHubs24 backup (it must be a JSON object).'], warnings, data: null };
  if (raw.format !== BACKUP_FORMAT) return { errors: [`This is not a ToolHubs24 backup file (format must be "${BACKUP_FORMAT}").`], warnings, data: null };
  if (!SUPPORTED_VERSIONS.includes(raw.version)) return { errors: [`Backup version ${JSON.stringify(raw.version)} is not supported (supported: ${SUPPORTED_VERSIONS.join(', ')}).`], warnings, data: null };
  const arr = (k) => (raw[k] === undefined ? [] : Array.isArray(raw[k]) ? raw[k] : (err(`"${k}" must be a list`), []));
  const lists = { authors: arr('authors'), categories: arr('categories'), tags: arr('tags'), media: arr('media'), articles: arr('articles'), article_tags: arr('article_tags'), slug_history: arr('slug_history') };
  for (const k of ['articles', 'authors', 'categories', 'tags', 'media']) if (lists[k].length > LIMITS[k]) err(`Too many ${k} in one restore (${lists[k].length}; the limit is ${LIMITS[k]}). Restore a smaller file or use D1 Time Travel.`);
  if (errors.length) return { errors, warnings, data: null };

  const seen = (set, slug, what, i) => { if (set.has(slug)) err(`${what} #${i + 1}: the slug "${slug}" appears more than once in the file`); set.add(slug); };
  const simple = (list, what, extra) => {
    const out = []; const ids = new Map(); const slugs = new Set();
    list.forEach((r, i) => {
      if (!isObj(r)) return err(`${what} #${i + 1} is not an object`);
      const name = text(r.name, 200), slug = text(r.slug, 80);
      if (!name || name.length > extra.nameMax) return err(`${what} #${i + 1}: name is required (${extra.nameMax} characters maximum)`);
      if (!SLUG.test(slug) || slug.length > 60) return err(`${what} "${name}": the slug must contain only lowercase letters, numbers and hyphens (60 characters maximum)`);
      seen(slugs, slug, what, i);
      const o = { name, slug, ...extra.pick(r) }; out.push(o); if (r.id !== undefined) ids.set(r.id, o);
    });
    return { out, ids };
  };
  const A = simple(lists.authors, 'Author', { nameMax: 80, pick: (r) => ({ bio: text(r.bio, 600), website: /^https?:\/\/\S{1,200}$/.test(String(r.website || '')) ? String(r.website) : '' }) });
  const C = simple(lists.categories, 'Category', { nameMax: 80, pick: (r) => ({ description: text(r.description, 300) }) });
  const T = simple(lists.tags, 'Tag', { nameMax: 40, pick: () => ({}) });
  const mediaByKey = new Map(); const mediaIds = new Map();
  lists.media.forEach((m, i) => {
    if (!isObj(m)) return err(`Image #${i + 1} is not an object`);
    if (!KEY.test(String(m.r2_key))) return err(`Image #${i + 1}: the storage key is not valid`);
    if (!MIMES.has(m.mime)) return err(`Image "${m.r2_key}": unsupported type`);
    const o = { r2_key: m.r2_key, filename: text(m.filename, 120) || m.r2_key.split('/').pop(), mime: m.mime, size: Number.isInteger(m.size) && m.size > 0 ? m.size : 0, alt: text(m.alt, 200), width: Number.isInteger(m.width) ? m.width : null, height: Number.isInteger(m.height) ? m.height : null };
    mediaByKey.set(o.r2_key, o); if (m.id !== undefined) mediaIds.set(m.id, o.r2_key);
  });
  const tagsOf = new Map();
  lists.article_tags.forEach((x) => { if (!isObj(x)) return; const t = T.ids.get(x.tag_id); if (!t) return; if (!tagsOf.has(x.article_id)) tagsOf.set(x.article_id, []); tagsOf.get(x.article_id).push(t); });

  const articles = []; const slugs = new Set(); const byOldId = new Map(); let droppedImages = 0, droppedTools = 0, dateFixes = 0;
  lists.articles.forEach((r, i) => {
    if (!isObj(r)) return err(`Article #${i + 1} is not an object`);
    const label = `Article "${text(r.title, 60) || '#' + (i + 1)}"`;
    let related = r.related_tools; if (typeof related === 'string') { try { related = JSON.parse(related); } catch { related = []; } }
    if (!Array.isArray(related)) related = [];
    const kept = toolSlugs ? related.filter((s) => toolSlugs.has(s)) : related; droppedTools += related.length - kept.length;
    const tagObjs = tagsOf.get(r.id) || [];
    const input = { title: r.title, slug: r.slug, excerpt: r.excerpt ?? '', content_html: typeof r.content_html === 'string' ? r.content_html : '', content_md: typeof r.content_md === 'string' ? r.content_md : '', seo_title: r.seo_title ?? '', meta_description: r.meta_description ?? '', focus_keyword: r.focus_keyword ?? '', canonical_url: r.canonical_url ?? '', og_title: r.og_title ?? '', og_description: r.og_description ?? '', image_alt: r.image_alt ?? '', robots_index: r.robots_index === 0 || r.robots_index === false ? 0 : 1, status: r.status, published_at: r.published_at ?? null, related_tools: kept, tags: tagObjs.map((t) => t.name) };
    const v = validateArticleInput(input);
    if (!r.slug) v.errors.push('Slug is required');
    if (v.errors.length) { v.errors.forEach((e) => err(`${label}: ${e}`)); return; }
    const o = v.value; seen(slugs, o.slug, 'Article', i);
    if (o.status === 'published' && !o.published_at) { o.published_at = (typeof r.updated_at === 'string' && !Number.isNaN(Date.parse(r.updated_at)) ? new Date(r.updated_at).toISOString() : nowIso()); dateFixes++; }
    o.content_html = cleanContent(o.content_html, origins); o.word_count = wordCount(o.content_html);
    if (o.status === 'published' && !(o.word_count > 0)) { err(`${label}: a published article needs content`); return; }
    const d = (x) => (typeof x === 'string' && !Number.isNaN(Date.parse(x)) ? new Date(x).toISOString() : nowIso());
    o.created_at = d(r.created_at); o.updated_at = d(r.updated_at);
    o.author_slug = A.ids.get(r.author_id)?.slug || null; o.category_slug = C.ids.get(r.category_id)?.slug || null;
    if (r.author_id != null && !o.author_slug) warn(`${label}: its author is not in the file, so it will have no author`);
    if (r.category_id != null && !o.category_slug) warn(`${label}: its category is not in the file, so it will have no category`);
    const key = r.featured_media_id != null ? mediaIds.get(r.featured_media_id) : null; o.media_key = key || null;
    if (r.featured_media_id != null && !key) { droppedImages++; }
    o.tag_slugs = tagObjs.map((t) => t.slug); o.tag_names = tagObjs.map((t) => t.name);
    if (o.tags) { delete o.tags; } o.source = 'restore';
    articles.push(o); if (r.id !== undefined) byOldId.set(r.id, o);
  });
  const history = []; const histSeen = new Set();
  lists.slug_history.forEach((h) => { if (!isObj(h) || !SLUG.test(String(h.slug)) || !byOldId.has(h.article_id)) return; if (slugs.has(h.slug) || histSeen.has(h.slug)) return; histSeen.add(h.slug); history.push({ slug: h.slug, article_slug: byOldId.get(h.article_id).slug }); });
  if (droppedTools) warn(`${droppedTools} related-tool link(s) point to tools that do not exist on this site and will be removed.`);
  if (droppedImages) warn(`${droppedImages} article(s) refer to an image that is not listed in the file; they will have no featured image.`);
  if (dateFixes) warn(`${dateFixes} published article(s) had no publication date; the last-updated date is used.`);
  if (Array.isArray(raw.api_keys) && raw.api_keys.length) warn('API keys are never restored (only their metadata is in a backup). Create new keys in the dashboard if needed.');
  const cap = (a) => (a.length > 50 ? [...a.slice(0, 50), `…and ${a.length - 50} more`] : a);
  return { errors: cap(errors), warnings: cap(warnings), data: errors.length ? null : { authors: A.out, categories: C.out, tags: T.out, articles, history, media: [...mediaByKey.values()], exported_at: typeof raw.exported_at === 'string' ? raw.exported_at : null, version: raw.version } };
}

const SIG_FIELDS = ['title', 'excerpt', 'content_html', 'status', 'published_at', 'image_alt', 'seo_title', 'meta_description', 'focus_keyword', 'canonical_url', 'og_title', 'og_description', 'robots_index'];
const norm = (v) => (v === undefined || v === null ? '' : typeof v === 'number' ? v : String(v));

/** Compare the file with the live database. Read-only. */
export async function planRestore(db, env, data) {
  const all = async (sql) => (await db.prepare(sql).all()).results;
  const exAuthors = new Map((await all(`SELECT * FROM authors`)).map((r) => [r.slug, r]));
  const exCats = new Map((await all(`SELECT * FROM categories`)).map((r) => [r.slug, r]));
  const exArt = new Map((await all(`SELECT a.*, au.slug AS author_slug, c.slug AS category_slug, m.r2_key AS media_key FROM articles a LEFT JOIN authors au ON au.id = a.author_id LEFT JOIN categories c ON c.id = a.category_id LEFT JOIN media m ON m.id = a.featured_media_id`)).map((r) => [r.slug, r]));
  const exTags = new Map(); for (const r of await all(`SELECT at.article_id, t.name FROM article_tags at JOIN tags t ON t.id = at.tag_id`)) { if (!exTags.has(r.article_id)) exTags.set(r.article_id, []); exTags.get(r.article_id).push(r.name); }
  const hist = new Map((await all(`SELECT slug, article_id FROM slug_history`)).map((r) => [r.slug, r.article_id]));
  const exMedia = new Set((await all(`SELECT r2_key FROM media`)).map((r) => r.r2_key));
  const D1Data = new Set((await all(`SELECT r2_key FROM media_data`)).map((r) => r.r2_key));
  const fileExists = async (k) => { if (D1Data.has(k)) return true; if (!env.MEDIA) return false; try { const o = await (env.MEDIA.head ? env.MEDIA.head(k) : env.MEDIA.get(k)); return !!o; } catch { return false; } };

  const diffOf = (a, b, fields) => fields.filter((f) => norm(a[f]) !== norm(b[f]));
  const simple = (list, ex, fields) => list.map((r) => { const e = ex.get(r.slug); if (!e) return { slug: r.slug, name: r.name, action: 'new', _data: r }; const changes = diffOf(r, e, fields); return { slug: r.slug, name: r.name, action: changes.length ? 'conflict' : 'unchanged', changes, _data: r }; });
  const authors = simple(data.authors, exAuthors, ['name', 'bio', 'website']);
  const categories = simple(data.categories, exCats, ['name', 'description']);

  const mediaState = new Map();
  for (const m of data.media) mediaState.set(m.r2_key, exMedia.has(m.r2_key) ? 'present' : (await fileExists(m.r2_key)) ? 'restorable' : 'missing');
  const articles = data.articles.map((r) => {
    const e = exArt.get(r.slug); const item = { slug: r.slug, title: r.title, status: r.status, _data: r };
    const mk = r.media_key && mediaState.get(r.media_key) !== 'missing' ? r.media_key : null; item.image_missing = !!(r.media_key && !mk);
    if (!e) { item.action = hist.has(r.slug) ? 'blocked' : 'new'; if (item.action === 'blocked') item.reason = 'This address is already used as a redirect for another article.'; return item; }
    const changes = diffOf(r, e, SIG_FIELDS);
    if (norm(r.author_slug) !== norm(e.author_slug)) changes.push('author'); if (norm(r.category_slug) !== norm(e.category_slug)) changes.push('category');
    if (JSON.stringify(r.related_tools || []) !== JSON.stringify((() => { try { return JSON.parse(e.related_tools || '[]'); } catch { return []; } })())) changes.push('related_tools');
    if ([...(exTags.get(e.id) || [])].sort().join('|') !== [...r.tag_names].sort().join('|')) changes.push('tags');
    if (norm(mk) !== norm(e.media_key)) changes.push('featured image');
    item.action = changes.length ? 'conflict' : 'unchanged'; item.changes = changes; item.existing_updated_at = e.updated_at; return item;
  });
  const count = (list, a) => list.filter((x) => x.action === a).length;
  const summary = { articles: { new: count(articles, 'new'), conflict: count(articles, 'conflict'), unchanged: count(articles, 'unchanged'), blocked: count(articles, 'blocked') },
    authors: { new: count(authors, 'new'), conflict: count(authors, 'conflict'), unchanged: count(authors, 'unchanged') }, categories: { new: count(categories, 'new'), conflict: count(categories, 'conflict'), unchanged: count(categories, 'unchanged') },
    images: { present: [...mediaState.values()].filter((s) => s === 'present').length, restorable: [...mediaState.values()].filter((s) => s === 'restorable').length, missing: [...mediaState.values()].filter((s) => s === 'missing').length } };
  summary.overwrites = summary.articles.conflict + summary.authors.conflict + summary.categories.conflict;
  return { summary, authors, categories, articles, mediaState };
}
const strip = (list) => list.map(({ _data, _row, ...x }) => x);
/** What the browser sees: no bodies, no internals. */
export const publicPlan = (p) => ({ summary: p.summary, authors: strip(p.authors), categories: strip(p.categories), articles: strip(p.articles).slice(0, 300), tags: [...new Set(p.articles.flatMap((a) => a._data.tag_names))].length });

const ART_COLS = ['slug', 'title', 'excerpt', 'content_html', 'content_md', 'status', 'published_at', 'image_alt', 'seo_title', 'meta_description', 'focus_keyword', 'canonical_url', 'og_title', 'og_description', 'robots_index', 'word_count', 'related_tools', 'created_at', 'updated_at', 'source'];
/** Build the single atomic batch. conflict: 'skip' keeps what exists, 'overwrite' replaces it. */
export function buildRestoreStatements(db, plan, { conflict, actor }) {
  const over = conflict === 'overwrite'; const st = []; const p = (sql, ...a) => st.push(db.prepare(sql).bind(...a)); const now = nowIso();
  for (const x of plan.authors) { const r = x._data; if (x.action === 'new') p(`INSERT INTO authors (name, slug, bio, website, created_at) VALUES (?, ?, ?, ?, ?)`, r.name, r.slug, r.bio, r.website, now); else if (x.action === 'conflict' && over) p(`UPDATE authors SET name = ?, bio = ?, website = ? WHERE slug = ?`, r.name, r.bio, r.website, r.slug); }
  for (const x of plan.categories) { const r = x._data; if (x.action === 'new') p(`INSERT INTO categories (name, slug, description, created_at) VALUES (?, ?, ?, ?)`, r.name, r.slug, r.description, now); else if (x.action === 'conflict' && over) p(`UPDATE categories SET name = ?, description = ? WHERE slug = ?`, r.name, r.description, r.slug); }
  const usedKeys = new Set(); const restored = new Set();
  for (const a of plan.articles) {
    const r = a._data; const write = a.action === 'new' || (a.action === 'conflict' && over); if (!write) continue; restored.add(r.slug);
    const mk = r.media_key && plan.mediaState.get(r.media_key) !== 'missing' ? r.media_key : null;
    if (mk && plan.mediaState.get(mk) === 'restorable' && !usedKeys.has(mk)) { usedKeys.add(mk); const m = plan.media.find((x) => x.r2_key === mk); p(`INSERT OR IGNORE INTO media (r2_key, filename, mime, size, alt, width, height, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`, m.r2_key, m.filename, m.mime, m.size, m.alt, m.width, m.height, now); }
    const val = (c) => (c === 'related_tools' ? JSON.stringify(r.related_tools || []) : r[c] ?? (c === 'content_md' || c === 'excerpt' ? '' : null));
    const refs = [r.author_slug, r.category_slug, mk];
    if (a.action === 'new') p(`INSERT INTO articles (${ART_COLS.join(',')}, author_id, category_id, featured_media_id) VALUES (${ART_COLS.map(() => '?').join(',')}, (SELECT id FROM authors WHERE slug = ?), (SELECT id FROM categories WHERE slug = ?), (SELECT id FROM media WHERE r2_key = ?))`, ...ART_COLS.map(val), ...refs);
    else { const upd = ART_COLS.filter((c) => c !== 'slug' && c !== 'created_at'); p(`UPDATE articles SET ${upd.map((c) => `${c} = ?`).join(', ')}, author_id = (SELECT id FROM authors WHERE slug = ?), category_id = (SELECT id FROM categories WHERE slug = ?), featured_media_id = (SELECT id FROM media WHERE r2_key = ?) WHERE slug = ?`, ...upd.map(val), ...refs, r.slug); }
    p(`DELETE FROM article_tags WHERE article_id = (SELECT id FROM articles WHERE slug = ?)`, r.slug);
    r.tag_names.forEach((name, i) => { p(`INSERT OR IGNORE INTO tags (name, slug) VALUES (?, ?)`, name, r.tag_slugs[i]); p(`INSERT OR IGNORE INTO article_tags (article_id, tag_id) SELECT a.id, t.id FROM articles a, tags t WHERE a.slug = ? AND t.slug = ?`, r.slug, r.tag_slugs[i]); });
  }
  for (const h of plan.history) if (restored.has(h.article_slug)) p(`INSERT OR IGNORE INTO slug_history (slug, article_id) SELECT ?, id FROM articles WHERE slug = ? AND NOT EXISTS (SELECT 1 FROM articles WHERE slug = ?)`, h.slug, h.article_slug, h.slug);
  p(`DELETE FROM tags WHERE id NOT IN (SELECT tag_id FROM article_tags)`);
  p(`INSERT INTO audit_log (at, actor, action, target) VALUES (?, ?, ?, ?)`, now, String(actor).slice(0, 200), 'backup.restore', `${restored.size} article(s), mode ${conflict}`);
  return { statements: st, restoredArticles: restored.size };
}

// ---- stored (safety) backups: kept in D1 in chunks so a backup of any realistic size fits the 2 MB row limit
const CHUNK = 400_000;
export async function storeBackup(db, { reason, actor }) {
  const json = JSON.stringify(await buildBackup(db)); const parts = []; for (let i = 0; i < json.length; i += CHUNK) parts.push(json.slice(i, i + CHUNK));
  const counts = JSON.parse(json).counts;
  const id = (await db.prepare(`INSERT INTO backups (created_at, created_by, reason, size, articles, parts) VALUES (?, ?, ?, ?, ?, ?)`).bind(nowIso(), String(actor || '').slice(0, 200), String(reason).slice(0, 80), json.length, counts.articles, parts.length).run()).meta.last_row_id;
  await db.batch([...parts.map((d, i) => db.prepare(`INSERT INTO backup_parts (backup_id, seq, data) VALUES (?, ?, ?)`).bind(id, i, d)),
    db.prepare(`DELETE FROM backup_parts WHERE backup_id NOT IN (SELECT id FROM backups ORDER BY id DESC LIMIT ?)`).bind(LIMITS.keep), db.prepare(`DELETE FROM backups WHERE id NOT IN (SELECT id FROM backups ORDER BY id DESC LIMIT ?)`).bind(LIMITS.keep)]);
  return { id, size: json.length, articles: counts.articles };
}
export const listStoredBackups = async (db) => (await db.prepare(`SELECT id, created_at, created_by, reason, size, articles FROM backups ORDER BY id DESC`).all()).results;
export async function readStoredBackup(db, id) {
  const row = await db.prepare(`SELECT id FROM backups WHERE id = ?`).bind(id).first(); if (!row) return null;
  return (await db.prepare(`SELECT data FROM backup_parts WHERE backup_id = ? ORDER BY seq`).bind(id).all()).results.map((r) => r.data).join('');
}

/** Full restore: validate, plan, confirm, safety backup, atomic apply. */
export async function restoreBackup(db, env, raw, { conflict = 'skip', confirmOverwrite = false, actor = '', origins = [], toolSlugs } = {}) {
  if (conflict !== 'skip' && conflict !== 'overwrite') throw new HttpError(422, 'conflict must be "skip" or "overwrite"');
  const parsed = parseBackup(raw, { origins, toolSlugs });
  if (!parsed.data) throw new HttpError(422, 'The backup file is not valid. Nothing was changed.', parsed.errors);
  const plan = await planRestore(db, env, parsed.data); plan.media = parsed.data.media; plan.history = parsed.data.history;
  if (conflict === 'overwrite' && plan.summary.overwrites > 0 && confirmOverwrite !== true) throw new HttpError(409, `This restore would overwrite ${plan.summary.overwrites} existing record(s). Confirmation is required.`);
  const safety = await storeBackup(db, { reason: 'automatic, before restore', actor });
  const { statements, restoredArticles } = buildRestoreStatements(db, plan, { conflict, actor });
  await db.batch(statements);
  const s = plan.summary; const over = conflict === 'overwrite';
  return { ok: true, safety_backup: safety, warnings: parsed.warnings, result: {
    articles_created: s.articles.new, articles_updated: over ? s.articles.conflict : 0, articles_skipped: (over ? 0 : s.articles.conflict) + s.articles.unchanged + s.articles.blocked, articles_blocked: s.articles.blocked,
    authors_created: s.authors.new, categories_created: s.categories.new, records_overwritten: over ? s.overwrites : 0, written: restoredArticles } };
}
