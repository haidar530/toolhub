// Loads content/blog/*.md into article objects. See BLOG-GUIDE.md for the owner-facing documentation.
import fs from 'node:fs';
import path from 'node:path';
import { renderMarkdown } from './markdown.js';
import { categories } from '../config/categories.js';
import { toolBySlug } from '../config/tools.registry.js';

const root = path.resolve(import.meta.dirname, '../..');
export const BLOG_DIR = path.join(root, 'content/blog');
/** Reads width/height from a WebP file header (lossy VP8, lossless VP8L or extended VP8X). Returns null if it is not a valid WebP. */
export function webpSize(buf) {
  if (buf.length < 30 || buf.toString('ascii', 0, 4) !== 'RIFF' || buf.toString('ascii', 8, 12) !== 'WEBP') return null;
  const kind = buf.toString('ascii', 12, 16);
  if (kind === 'VP8 ') return { width: buf.readUInt16LE(26) & 0x3fff, height: buf.readUInt16LE(28) & 0x3fff };
  if (kind === 'VP8L') return { width: 1 + (((buf[22] & 0x3f) << 8) | buf[21]), height: 1 + (((buf[24] & 0xf) << 10) | (buf[23] << 2) | ((buf[22] & 0xc0) >> 6)) };
  if (kind === 'VP8X') return { width: 1 + buf.readUIntLE(24, 3), height: 1 + buf.readUIntLE(27, 3) };
  return null;
}
const unq = (v) => v.replace(/^(['"])(.*)\1$/, '$2');

export function parseFrontMatter(raw) {
  const m = raw.replace(/^﻿/, '').match(/^---\n([\s\S]*?)\n---\n?([\s\S]*)$/);
  if (!m) throw new Error('missing front matter (the file must start with a --- block)');
  const meta = {};
  for (const line of m[1].split('\n')) {
    if (!line.trim() || line.trim().startsWith('#')) continue;
    const k = line.match(/^([A-Za-z][\w-]*):\s*(.*)$/); if (!k) throw new Error(`cannot read front matter line: "${line}"`);
    let v = k[2].trim();
    if (/^\[.*\]$/.test(v)) v = v.slice(1, -1).split(',').map((x) => unq(x.trim())).filter(Boolean);
    else if (v === 'true') v = true; else if (v === 'false') v = false; else v = unq(v);
    meta[k[1]] = v;
  }
  return { meta, body: m[2] };
}

export const categoryIdFor = (name) => (categories.find((c) => c.id === name || c.slug === name || c.name.toLowerCase() === String(name).toLowerCase()) || {}).id;

export function loadArticles({ today = new Date().toISOString().slice(0, 10), dir = BLOG_DIR, publicDir = path.join(root, 'public') } = {}) {
  if (!fs.existsSync(dir)) return [];
  const out = [], seen = new Set();
  for (const f of fs.readdirSync(dir).filter((x) => x.endsWith('.md') && !x.startsWith('_')).sort()) {
    const where = `content/blog/${f}`, fail = (m) => { throw new Error(`${where}: ${m}`); };
    let parsed; try { parsed = parseFrontMatter(fs.readFileSync(path.join(dir, f), 'utf8')); } catch (e) { fail(e.message); }
    const { meta, body } = parsed, slug = meta.slug || f.replace(/\.md$/, '');
    if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(slug)) fail(`slug "${slug}" must be lowercase letters, numbers and hyphens`);
    if (seen.has(slug)) fail(`duplicate slug "${slug}"`); seen.add(slug);
    if (!meta.title) fail('title is required'); if (!meta.description) fail('description is required');
    const draft = meta.draft !== false; // anything but an explicit "draft: false" stays hidden
    if (!draft && !/^\d{4}-\d{2}-\d{2}$/.test(meta.date || '')) fail('a published article needs date: YYYY-MM-DD');
    if (meta.updated && !/^\d{4}-\d{2}-\d{2}$/.test(meta.updated)) fail('updated must be YYYY-MM-DD');
    const scheduled = !draft && meta.date > today; // future-dated posts stay hidden until a build on/after that date
    let r; try { r = renderMarkdown(body, { sizeOf: (src) => { try { return webpSize(fs.readFileSync(path.join(publicDir, src))); } catch { return null; } } }); } catch (e) { fail(e.message); }
    for (const s of r.images) { if (!s.startsWith('/')) fail(`image "${s}" must be a file in public/images/blog/ (use /images/blog/name.webp); external images are not allowed`); if (!fs.existsSync(path.join(publicDir, s))) fail(`image file not found: public${s}`); }
    const catName = meta.category || 'Utility Tools', categoryId = categoryIdFor(catName) || 'utility';
    const tools = [].concat(meta.tools || []); for (const t of tools) if (!toolBySlug[t]) fail(`unknown tool slug "${t}" in tools`);
    let image = meta.image || (fs.existsSync(path.join(publicDir, 'images/blog', slug + '.webp')) ? `/images/blog/${slug}.webp` : '');
    if (image && !fs.existsSync(path.join(publicDir, image))) fail(`featured image not found: public${image}`);
    if (image && !meta.imageAlt) fail('imageAlt (describe the featured image) is required when there is a featured image');
    let imageSize = null;
    if (image) {
      if (!/\.webp$/i.test(image)) fail(`featured image must be a .webp file (got ${image}); convert it with: npm run blog:image -- your-picture.jpg ${slug}`);
      imageSize = webpSize(fs.readFileSync(path.join(publicDir, image)));
      if (!imageSize) fail(`public${image} is not a valid WebP file (renaming a JPG or PNG does not convert it; use: npm run blog:image -- your-picture.jpg ${slug})`);
    }
    out.push({
      slug, title: meta.title, description: meta.description, category: (categories.find((c) => c.id === categoryId) || {}).name || catName, categoryId, icon: meta.icon || 'book-open', tools,
      draft, scheduled, hidden: draft || scheduled, published: meta.date || '', updated: meta.updated || '', featured: meta.featured === true, image, imageW: imageSize?.width || 0, imageH: imageSize?.height || 0, imageAlt: meta.imageAlt || '', imageCaption: meta.imageCaption || '',
      seoTitle: meta.seoTitle || '', keywords: [].concat(meta.keywords || []), canonical: meta.canonical || '', noindex: meta.noindex === true,
      html: r.html, toc: r.toc, words: r.words, readingMinutes: Math.max(1, Math.round(r.words / 220)),
    });
  }
  return out.sort((a, b) => (b.published || '').localeCompare(a.published || '') || a.slug.localeCompare(b.slug));
}
