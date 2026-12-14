import { describe, it, expect } from 'vitest';
import { validateSettings, applySiteSettings } from '../../src/config/site-settings.js';
import { site as built } from '../../src/config/site.config.js';
import { brandInner } from '../../src/templates/html.js';
import { renderArticle } from '../../src/cms/render.js';
import fs from 'node:fs';
import path from 'node:path';

const fresh = () => ({ ...built, name: 'ToolHubs24', logo: '/images/brand/toolhubs24-logo-600.png', logoHasName: true, logoMobile: '/images/brand/toolhubs24-icon-64.png', logoIcon: '/images/brand/toolhubs24-icon-192.png', schemaLogo: '/images/brand/toolhubs24-icon-512.png' });

describe('logo settings', () => {
  it('validates the "logo already contains the brand name" option', () => {
    expect(validateSettings({ logo: '/media/2026/a.png', logoHasName: true })).toMatchObject({ value: { logo: '/media/2026/a.png', logoHasName: true }, errors: [] });
    expect(validateSettings({ logoHasName: 'yes' }).errors.map((e) => e.field)).toEqual(['logoHasName']);
    expect(validateSettings({ logoHasName: false }).value).toEqual({});
  });
  it('built-in logo: wordmark only (no repeated name text), icon on very small screens', () => {
    const html = (() => { const o = Object.assign(built, fresh()); return brandInner(); })();
    expect(html).toContain('class="brand-logo"'); expect(html).toContain('alt="ToolHubs24"'); expect(html).toContain('srcset="/images/brand/toolhubs24-icon-64.png"'); expect(html).not.toContain('<span>');
  });
  it('a new brand name without a new logo falls back to the icon plus the new name', () => {
    const s = applySiteSettings(fresh(), { brandName: 'Acme' }); expect(s.logo).toBe('/images/brand/toolhubs24-icon-192.png'); expect(s.logoHasName).toBe(false); expect(s.schemaLogo).toBe('');
    expect(applySiteSettings(fresh(), { brandName: 'ToolHubs24' }).logoHasName).toBe(true);
  });
  it('a custom logo replaces the built-in one and is shown with the name unless it says it contains it', () => {
    const a = applySiteSettings(fresh(), { logo: '/media/2026/x.png' }); expect(a.logo).toBe('/media/2026/x.png'); expect(a.logoHasName).toBe(false); expect(a.logoMobile).toBe(''); expect(a.schemaLogo).toBe('');
    expect(applySiteSettings(fresh(), { logo: '/media/2026/x.png', logoHasName: true }).logoHasName).toBe(true);
  });
});

describe('related tool cards in articles', () => {
  const site = { name: 'ToolHubs24', logo: '/l.png', defaultOgImage: '/o.png' };
  const a = { title: 'T', slug: 't', content_html: '<p>x</p>', published_at: '2026-01-01T00:00:00Z', updated_at: '2026-01-01T00:00:00Z', word_count: 10, tags: [], image_alt: '', author: { name: 'Ann Writer', bio: 'Bio' }, category: { name: 'Guides', slug: 'guides' } };
  it('renders icon, name, description, Use Tool button and the internal link; author and category are in place', () => {
    const r = renderArticle({ origin: 'https://toolhubs24.com', site, article: a, related: [], tools: [{ slug: 'image-compressor', name: 'Image Compressor', url: '/compress-image/', description: 'Shrink images.', iconSvg: '<svg class="icon"></svg>' }] });
    expect(r.body).toContain('<h2 id="related-tools">Related tools</h2>'); expect(r.body).toContain('<a class="card tool-card" href="/compress-image/">'); expect(r.body).toContain('<svg class="icon"></svg>'); expect(r.body).toContain('<h3>Image Compressor</h3>'); expect(r.body).toContain('Shrink images.'); expect(r.body).toContain('Use Tool');
    expect(r.body).toContain('class="badge" href="/blog/category/guides/">Guides</a>'); expect(r.body).toContain('By Ann Writer'); expect(r.body).toContain('aria-label="About the author"');
    expect(r.body.indexOf('Related tools')).toBeGreaterThan(r.body.indexOf('article-body'));
  });
  it('renders no tool section when none are selected', () => {
    expect(renderArticle({ origin: 'https://toolhubs24.com', site, article: a, related: [], tools: [] }).body).not.toContain('Related tools');
  });
});

describe('default social sharing image', () => {
  it('is a 1200x630 JPEG under 150 KB and is the configured default', () => {
    expect(built.defaultOgImage).toBe('/images/og-default.jpg');
    const f = path.resolve(import.meta.dirname, '../../public', built.defaultOgImage.slice(1)); const b = fs.readFileSync(f);
    expect(b.length).toBeLessThan(150 * 1024); expect([b[0], b[1], b[2]]).toEqual([0xff, 0xd8, 0xff]);
    let i = 2; while (i < b.length) { if (b[i] !== 0xff) { i++; continue; } const m = b[i + 1]; if (m >= 0xc0 && m <= 0xc3) { expect([b.readUInt16BE(i + 7), b.readUInt16BE(i + 5)]).toEqual([1200, 630]); break; } i += 2 + b.readUInt16BE(i + 2); }
    expect(fs.existsSync(path.resolve(import.meta.dirname, '../../public/images/og-default.png'))).toBe(false);
  });
});
