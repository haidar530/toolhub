import { isValidSlug } from './slug.js';

const str = (v, max, name, errs, { required = false, min = 0 } = {}) => {
  if (v === undefined || v === null) { if (required) errs.push(`${name} is required`); return undefined; }
  if (typeof v !== 'string') { errs.push(`${name} must be text`); return undefined; }
  const t = v.replace(/\0/g, '').trim();
  if (required && !t) errs.push(`${name} is required`);
  if (t.length > max) errs.push(`${name} must be at most ${max} characters`);
  if (t && t.length < min) errs.push(`${name} must be at least ${min} characters`);
  return t;
};
const toIso = (v, name, errs) => { if (v === null || v === '') return null; const d = new Date(v); if (Number.isNaN(d.getTime()) || typeof v !== 'string' && typeof v !== 'number') { errs.push(`${name} is not a valid date`); return undefined; } return d.toISOString(); };
const int = (v, name, errs) => { if (v === null || v === '') return null; const n = Number(v); if (!Number.isInteger(n) || n < 1) { errs.push(`${name} must be an id`); return undefined; } return n; };

/** Validates and normalises article fields. Only fields present in `input` are returned (so it works for partial updates). */
export function validateArticleInput(input, { partial = false } = {}) {
  const errs = []; const o = {}; const has = (k) => Object.prototype.hasOwnProperty.call(input, k);
  if (!input || typeof input !== 'object' || Array.isArray(input)) return { errors: ['Request body must be a JSON object'], value: {} };
  if (has('title') || !partial) o.title = str(input.title, 200, 'Title', errs, { required: true });
  if (has('slug')) { const s = str(input.slug, 80, 'Slug', errs); if (s !== undefined && s !== '') { if (!isValidSlug(s)) errs.push('Slug may contain lowercase letters, numbers and single hyphens, and must not be a reserved word'); else o.slug = s; } else o.slug = ''; }
  if (has('excerpt')) o.excerpt = str(input.excerpt, 300, 'Excerpt', errs);
  if (has('content_html')) o.content_html = typeof input.content_html === 'string' ? input.content_html : (errs.push('content_html must be text'), undefined);
  if (has('content_md')) o.content_md = typeof input.content_md === 'string' ? input.content_md.slice(0, 400000) : (errs.push('content_md must be text'), undefined);
  if (has('seo_title')) o.seo_title = str(input.seo_title, 70, 'SEO title', errs);
  if (has('meta_description')) o.meta_description = str(input.meta_description, 320, 'Meta description', errs);
  if (has('focus_keyword')) o.focus_keyword = str(input.focus_keyword, 100, 'Focus keyword', errs);
  if (has('canonical_url')) { const c = str(input.canonical_url, 500, 'Canonical URL', errs); if (c) { try { const u = new URL(c); if (!/^https?:$/.test(u.protocol)) throw new Error(); o.canonical_url = u.toString(); } catch { errs.push('Canonical URL must be a full http(s) address'); } } else o.canonical_url = ''; }
  if (has('og_title')) o.og_title = str(input.og_title, 100, 'Open Graph title', errs);
  if (has('og_description')) o.og_description = str(input.og_description, 300, 'Open Graph description', errs);
  if (has('image_alt')) o.image_alt = str(input.image_alt, 200, 'Image alt text', errs);
  if (has('robots_index')) o.robots_index = input.robots_index === false || input.robots_index === 0 || input.robots_index === 'noindex' ? 0 : 1;
  if (has('status')) { if (input.status !== 'draft' && input.status !== 'published') errs.push('Status must be draft or published'); else o.status = input.status; }
  if (has('published_at')) o.published_at = toIso(input.published_at, 'Publication date', errs);
  if (has('author_id')) o.author_id = int(input.author_id, 'Author', errs);
  if (has('category_id')) o.category_id = int(input.category_id, 'Category', errs);
  if (has('featured_media_id')) o.featured_media_id = int(input.featured_media_id, 'Featured image', errs);
  if (has('tags')) { if (!Array.isArray(input.tags) || input.tags.length > 12) errs.push('Tags must be a list of at most 12 names'); else { const t = [...new Set(input.tags.map((x) => String(x).replace(/\s+/g, ' ').trim()).filter(Boolean))]; if (t.some((x) => x.length > 40)) errs.push('Each tag must be at most 40 characters'); o.tags = t; } }
  if (has('related_tools')) { if (!Array.isArray(input.related_tools) || input.related_tools.length > 6 || input.related_tools.some((x) => typeof x !== 'string' || !/^[a-z0-9-]{1,80}$/.test(x))) errs.push('related_tools must be a list of at most 6 tool slugs'); else o.related_tools = [...new Set(input.related_tools)]; }
  return { errors: errs, value: o };
}
