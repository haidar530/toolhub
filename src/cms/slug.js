export const RESERVED_SLUGS = new Set(['page', 'category', 'tag', 'search', 'feed', 'rss', 'admin', 'api', 'author', 'new']);
export function slugify(text, max = 80) {
  const s = String(text || '').normalize('NFKD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/&/g, ' and ').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
  return s.slice(0, max).replace(/-+$/g, '');
}
export const isValidSlug = (s) => typeof s === 'string' && s.length >= 1 && s.length <= 80 && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(s) && !RESERVED_SLUGS.has(s);
