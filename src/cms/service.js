// Article, media and API-key business logic shared by the admin API and the external REST API.
import * as S from './store.js';
import { sanitizeHtml, htmlToText } from './sanitize.js';
import { markdownToHtml, parseFrontMatter } from './markdown.js';
import { slugify } from './slug.js';
import { validateArticleInput } from './validate.js';
import { wordCount, truncate } from './seo.js';

export class HttpError extends Error { constructor(status, message, details) { super(message); this.status = status; this.details = details; } }

export const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
export const MAX_D1_IMAGE_BYTES = 1_500_000; // D1 rows are limited to 2 MB; used only when no R2 bucket is connected
export const SCOPES = ['articles:read', 'articles:write', 'articles:publish', 'media:write'];

/** Sanitization settings: images may only come from this site (the CSP blocks other image hosts anyway). */
export const sanitizeOpts = (origins = []) => ({ origins });
export const cleanContent = (html, origins) => sanitizeHtml(html, sanitizeOpts(origins));

async function checkRefs(db, v, toolSlugs) {
  if (v.author_id && !(await S.getAuthor(db, v.author_id))) throw new HttpError(422, 'Unknown author', ['author_id does not exist']);
  if (v.category_id && !(await S.getCategory(db, v.category_id))) throw new HttpError(422, 'Unknown category', ['category_id does not exist']);
  if (v.featured_media_id && !(await S.getMedia(db, v.featured_media_id))) throw new HttpError(422, 'Unknown image', ['featured_media_id does not exist']);
  if (toolSlugs && v.related_tools) { const bad = v.related_tools.filter((t) => !toolSlugs.has(t)); if (bad.length) throw new HttpError(422, 'Unknown tools', [`Unknown tool slug(s): ${bad.join(', ')}`]); }
}

/** Builds the stored content fields from html and/or markdown input. */
function contentFields(v, origins) {
  const out = {};
  if (v.content_md !== undefined && v.content_html === undefined) { const { body } = parseFrontMatter(v.content_md); out.content_html = cleanContent(markdownToHtml(body), origins); out.content_md = v.content_md; }
  else if (v.content_html !== undefined) { out.content_html = cleanContent(v.content_html, origins); if (v.content_md !== undefined) out.content_md = v.content_md; else out.content_md = ''; }
  if (out.content_html !== undefined) out.word_count = wordCount(out.content_html);
  return out;
}

export async function createArticle(db, input, { origins = [], toolSlugs, source = 'admin', actor = '', allowPublish = true } = {}) {
  const { errors, value } = validateArticleInput(input);
  if (errors.length) throw new HttpError(422, 'Validation failed', errors);
  await checkRefs(db, value, toolSlugs);
  const want = value.status === 'published';
  if (want && !allowPublish) throw new HttpError(403, 'This credential may not publish', ['Missing scope articles:publish']);
  const base = value.slug || slugify(value.title);
  if (!base) throw new HttpError(422, 'Validation failed', ['Could not build a URL slug from the title; enter one']);
  if (value.slug && await S.slugTaken(db, value.slug)) throw new HttpError(409, 'That slug is already used', ['slug is taken']);
  const slug = value.slug || await S.uniqueSlug(db, base);
  const c = contentFields(value, origins);
  if (want && !(c.word_count > 0)) throw new HttpError(422, 'Validation failed', ['An article needs content before it can be published']);
  const now = new Date().toISOString();
  const row = { ...value, ...c, slug, source, status: want ? 'published' : 'draft', published_at: want ? (value.published_at || now) : (value.published_at ?? null), content_html: c.content_html ?? '', word_count: c.word_count ?? 0, excerpt: value.excerpt ?? '' };
  delete row.tags;
  const id = await S.insertArticle(db, { ...row, tags: value.tags });
  await S.audit(db, actor, want ? 'article.create+publish' : 'article.create', `#${id} ${slug}`);
  return S.getArticleById(db, id);
}

export async function updateArticle(db, id, input, { origins = [], toolSlugs, actor = '', allowPublish = true } = {}) {
  const cur = await S.getArticleById(db, id); if (!cur) throw new HttpError(404, 'Article not found');
  const { errors, value } = validateArticleInput(input, { partial: true });
  if (errors.length) throw new HttpError(422, 'Validation failed', errors);
  await checkRefs(db, value, toolSlugs);
  const isLive = cur.status === 'published';
  if ((isLive || value.status === 'published') && !allowPublish) throw new HttpError(403, 'This credential may not change or publish live articles', ['Missing scope articles:publish']);
  const c = contentFields(value, origins); const row = { ...value, ...c }; delete row.tags;
  if (value.slug !== undefined) {
    if (value.slug === '') delete row.slug;
    else if (value.slug !== cur.slug) {
      if (await S.slugTaken(db, value.slug, id)) throw new HttpError(409, 'That slug is already used', ['slug is taken']);
      await S.dropSlugHistory(db, value.slug);
      if (isLive) await S.addSlugHistory(db, cur.slug, id); // old public URL will 301 to the new one
    } else delete row.slug;
  }
  const finalStatus = row.status ?? cur.status; const finalContent = c.content_html ?? cur.content_html;
  if (finalStatus === 'published') {
    if (!(wordCount(finalContent) > 0)) throw new HttpError(422, 'Validation failed', ['An article needs content before it can be published']);
    if (cur.status !== 'published' && row.published_at === undefined) row.published_at = new Date().toISOString();
    if (row.published_at === null) row.published_at = new Date().toISOString();
  }
  await S.updateArticleRow(db, id, { ...row, ...(value.tags ? { tags: value.tags } : {}) });
  await S.audit(db, actor, 'article.update', `#${id}`);
  return S.getArticleById(db, id);
}

export async function setPublished(db, id, publish, { at, actor = '' } = {}) {
  const cur = await S.getArticleById(db, id); if (!cur) throw new HttpError(404, 'Article not found');
  if (publish) {
    if (!(wordCount(cur.content_html) > 0)) throw new HttpError(422, 'Validation failed', ['An article needs content before it can be published']);
    let when = new Date().toISOString();
    if (at) { const d = new Date(at); if (Number.isNaN(d.getTime())) throw new HttpError(422, 'Validation failed', ['Publication date is not valid']); when = d.toISOString(); }
    await S.updateArticleRow(db, id, { status: 'published', published_at: when });
  } else await S.updateArticleRow(db, id, { status: 'draft' });
  await S.audit(db, actor, publish ? 'article.publish' : 'article.unpublish', `#${id}`);
  return S.getArticleById(db, id);
}

/** Converts pasted/uploaded Markdown or HTML to sanitized HTML plus any front-matter metadata. Nothing is stored. */
export function importContent({ format, text }, origins = []) {
  if (typeof text !== 'string' || !text.trim()) throw new HttpError(422, 'Nothing to import');
  if (text.length > 400000) throw new HttpError(413, 'Content is too large to import (400,000 characters maximum)');
  if (format === 'html') {
    const html = cleanContent(text, origins); const h1 = text.match(/<h1[^>]*>([\s\S]*?)<\/h1>/i);
    return { title: h1 ? htmlToText(h1[1]).slice(0, 200) : '', content_html: h1 ? cleanContent(text.replace(h1[0], ''), origins) : html, meta: {} };
  }
  const { meta, body } = parseFrontMatter(text); let md = body; let title = typeof meta.title === 'string' ? meta.title : '';
  const m = md.match(/^\s*#\s+(.+?)\s*#*\s*(?:\n|$)/); if (m && !title) { title = m[1].trim(); md = md.slice(m[0].length); } else if (m && title && m[1].trim() === title) md = md.slice(m[0].length);
  const content_html = cleanContent(markdownToHtml(md), origins);
  const patch = {};
  const map = { description: 'meta_description', meta_description: 'meta_description', excerpt: 'excerpt', slug: 'slug', seo_title: 'seo_title', keyword: 'focus_keyword', focus_keyword: 'focus_keyword', canonical: 'canonical_url', canonical_url: 'canonical_url', image_alt: 'image_alt' };
  for (const [k, f] of Object.entries(map)) if (typeof meta[k] === 'string') patch[f] = meta[k];
  if (Array.isArray(meta.tags)) patch.tags = meta.tags; else if (typeof meta.tags === 'string') patch.tags = meta.tags.split(',').map((x) => x.trim()).filter(Boolean);
  if (typeof meta.category === 'string') patch.category_name = meta.category;
  if (!patch.excerpt && !patch.meta_description) patch.meta_description = truncate(htmlToText(content_html), 155);
  return { title, content_html, content_md: text, meta: patch };
}

// ---- media
const SIGS = [
  { mime: 'image/png', ext: 'png', test: (b) => b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47 && b[4] === 0x0d && b[5] === 0x0a && b[6] === 0x1a && b[7] === 0x0a },
  { mime: 'image/jpeg', ext: 'jpg', test: (b) => b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff },
  { mime: 'image/gif', ext: 'gif', test: (b) => b[0] === 0x47 && b[1] === 0x49 && b[2] === 0x46 && b[3] === 0x38 },
  { mime: 'image/webp', ext: 'webp', test: (b) => b[0] === 0x52 && b[1] === 0x49 && b[2] === 0x46 && b[3] === 0x46 && b[8] === 0x57 && b[9] === 0x45 && b[10] === 0x42 && b[11] === 0x50 },
  { mime: 'image/avif', ext: 'avif', test: (b) => b[4] === 0x66 && b[5] === 0x74 && b[6] === 0x79 && b[7] === 0x70 && String.fromCharCode(b[8], b[9], b[10], b[11]) === 'avif' },
];
export function detectImage(bytes) { for (const s of SIGS) if (bytes.length > 12 && s.test(bytes)) return s; return null; }
function dims(bytes, mime) {
  try {
    if (mime === 'image/png') { const dv = new DataView(bytes.buffer, bytes.byteOffset); return { width: dv.getUint32(16), height: dv.getUint32(20) }; }
    if (mime === 'image/gif') return { width: bytes[6] | (bytes[7] << 8), height: bytes[8] | (bytes[9] << 8) };
    if (mime === 'image/jpeg') { let i = 2; while (i < bytes.length - 9) { if (bytes[i] !== 0xff) { i++; continue; } const m = bytes[i + 1]; if (m >= 0xc0 && m <= 0xcf && m !== 0xc4 && m !== 0xc8 && m !== 0xcc) return { height: (bytes[i + 5] << 8) | bytes[i + 6], width: (bytes[i + 7] << 8) | bytes[i + 8] }; i += 2 + ((bytes[i + 2] << 8) | bytes[i + 3]); } }
  } catch { /* dimensions are optional */ }
  return {};
}
const randomKey = () => { const b = crypto.getRandomValues(new Uint8Array(12)); return [...b].map((x) => x.toString(16).padStart(2, '0')).join(''); };

/** Validates by file signature (never trusts the browser-supplied type) and stores the image in R2. */
export async function saveImage(env, { bytes, filename, alt = '' }, { actor = '' } = {}) {
  if (!(bytes instanceof Uint8Array) || !bytes.length) throw new HttpError(422, 'No image received');
  if (!env.MEDIA && !env.DB) throw new HttpError(503, 'No storage is connected. See the setup guide.');
  const limit = env.MEDIA ? MAX_IMAGE_BYTES : MAX_D1_IMAGE_BYTES;
  if (bytes.length > limit) throw new HttpError(413, env.MEDIA ? `Image is too large (maximum ${MAX_IMAGE_BYTES / 1024 / 1024} MB)` : `Image is too large (maximum 1.5 MB without R2 image storage; compress it first or connect R2, see ADMIN-SETUP.md)`);
  const kind = detectImage(bytes); if (!kind) throw new HttpError(415, 'Unsupported image. Upload a JPEG, PNG, WebP, GIF or AVIF file. SVG and other types are not accepted.');
  const base = slugify(String(filename || 'image').replace(/\.[^.]+$/, ''), 50) || 'image';
  const key = `${new Date().getUTCFullYear()}/${randomKey()}-${base}.${kind.ext}`;
  if (env.MEDIA) await env.MEDIA.put(key, bytes, { httpMetadata: { contentType: kind.mime, cacheControl: 'public, max-age=31536000, immutable' } });
  else await S.putMediaData(env.DB, key, bytes);
  const d = dims(bytes, kind.mime);
  const id = await S.insertMedia(env.DB, { r2_key: key, filename: `${base}.${kind.ext}`, mime: kind.mime, size: bytes.length, alt: String(alt).slice(0, 200), ...d });
  await S.audit(env.DB, actor, 'media.upload', `#${id} ${key}`);
  return { ...(await S.getMedia(env.DB, id)), url: `/media/${key}` };
}

// ---- API keys
const b64url = (u8) => btoa(String.fromCharCode(...u8)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
export const sha256Hex = async (s) => [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)))].map((b) => b.toString(16).padStart(2, '0')).join('');
export async function createApiKey(db, { name, scopes }, actor = '') {
  const n = String(name || '').trim(); if (!n || n.length > 80) throw new HttpError(422, 'Name is required (80 characters maximum)');
  const sc = [...new Set(scopes || [])]; if (!sc.length || sc.some((s) => !SCOPES.includes(s))) throw new HttpError(422, `Choose at least one scope: ${SCOPES.join(', ')}`);
  const prefix = b64url(crypto.getRandomValues(new Uint8Array(6))).replace(/[-_]/g, 'x').slice(0, 8);
  const token = `thk_${prefix}_${b64url(crypto.getRandomValues(new Uint8Array(32))).replace(/[-_]/g, 'y')}`;
  const id = await S.insertApiKey(db, { name: n, prefix, hash: await sha256Hex(token), scopes: sc, createdBy: actor });
  await S.audit(db, actor, 'apikey.create', `#${id} ${n}`);
  return { id, name: n, prefix, scopes: sc, token }; // the token is shown once and never stored
}
