import { describe, it, expect } from 'vitest';
import { validateSettings, normalizeDomain, safeDomain, applySiteSettings, settingsHash, envSettings, faviconType } from '../../src/config/site-settings.js';

const fields = (r) => r.errors.map((e) => e.field).sort();
describe('validateSettings', () => {
  it('accepts a complete valid set and trims text', () => {
    const r = validateSettings({ brandName: '  Acme   Tools ', tagline: 'Handy', logo: '/media/2026/ab-logo.png', favicon: 'https://cdn.example.com/f.ico', ogImage: '/media/2026/x-og.webp', contactEmail: 'hi@acme.example', seoTitle: 'Acme – tools', metaDescription: 'Free tools.', social: { twitter: 'https://x.com/acme', pinterest: '' } });
    expect(r.errors).toEqual([]); expect(r.value.brandName).toBe('Acme Tools'); expect(r.value.social).toEqual({ twitter: 'https://x.com/acme' });
  });
  it('treats empty values as “use the default”', () => { expect(validateSettings({ brandName: '', logo: '', social: {} })).toEqual({ value: {}, errors: [] }); });
  it('rejects markup, control characters, over-long text and unknown keys', () => {
    expect(fields(validateSettings({ brandName: '<b>x</b>' }))).toEqual(['brandName']); expect(fields(validateSettings({ tagline: 'x'.repeat(121) }))).toEqual(['tagline']);
    expect(fields(validateSettings({ seoTitle: 'a\u0000b' }))).toEqual(['seoTitle']); expect(fields(validateSettings({ evil: 1, social: { myspace: 'https://x.com/a' } }))).toEqual(['evil', 'social.myspace']);
    expect(fields(validateSettings({ brandName: 5 }))).toEqual(['brandName']); expect(validateSettings(null).errors.length).toBe(1); expect(validateSettings([]).errors.length).toBe(1);
  });
  it('only allows safe image references', () => {
    for (const bad of ['javascript:alert(1)', 'http://x.example/a.png', '//evil.example/a.png', '/../etc/a.png', '/media/a b.png', '/media/a.exe', 'data:image/png;base64,AAAA', 'https://u:p@x.example/a.png', 'https://localhost/a.png', 'https://x.example/a".png', '/media/a.svg?x=<']) expect(fields(validateSettings({ logo: bad })), bad).toEqual(['logo']);
    expect(validateSettings({ logo: '/images/logo.svg' }).errors).toEqual([]); expect(fields(validateSettings({ ogImage: '/images/a.svg' }))).toEqual(['ogImage']); expect(validateSettings({ favicon: '/favicon.ico' }).errors).toEqual([]);
  });
  it('validates email and social links', () => {
    for (const bad of ['no-at', 'a@b', 'a b@c.com', 'a@b.com, c@d.com', '"x"@y.com', '<a@b.com>']) expect(fields(validateSettings({ contactEmail: bad })), bad).toEqual(['contactEmail']);
    for (const bad of ['http://x.com/a', 'javascript:alert(1)', 'x.com/a', 'https://x', 'https://x.com/a b']) expect(fields(validateSettings({ social: { facebook: bad } })), bad).toEqual(['social.facebook']);
  });
});

describe('domain handling', () => {
  it('normalises domains and rejects paths, credentials and non-https', () => {
    expect(normalizeDomain('Example.COM')).toBe('https://example.com'); expect(normalizeDomain('https://www.example.com/')).toBe('https://www.example.com'); expect(normalizeDomain('')).toBe(''); expect(normalizeDomain('http://localhost:4400')).toBe('http://localhost:4400');
    for (const bad of ['http://example.com', 'https://example.com/blog', 'https://example.com?x=1', 'https://u:p@example.com', 'intranet', 'ftp://example.com']) expect(() => normalizeDomain(bad), bad).toThrow();
    expect(safeDomain('nope/path')).toBe(''); expect(safeDomain('toolhub.example')).toBe('https://toolhub.example');
  });
});

describe('applySiteSettings / hash / env', () => {
  const base = () => ({ name: 'ToolHub', tagline: 't', description: 'd', logo: '/l.svg', favicon: '/f.svg', defaultOgImage: '/o.png', pinterestImage: '/p.png', contactEmail: 'a@b.co', social: { pinterest: '', twitter: '' } });
  it('overrides only what is set and flags the social image override', () => {
    const s = applySiteSettings(base(), { brandName: 'Acme', social: { twitter: 'https://x.com/a' } }); expect(s.name).toBe('Acme'); expect(s.tagline).toBe('t'); expect(s.social).toEqual({ pinterest: '', twitter: 'https://x.com/a' }); expect(s.ogOverride).toBeUndefined();
    const o = applySiteSettings(base(), { ogImage: '/media/x.png', seoTitle: 'T', metaDescription: 'M', logo: '/media/l.png', favicon: '/media/f.png', contactEmail: 'n@e.co' });
    expect(o).toMatchObject({ defaultOgImage: '/media/x.png', pinterestImage: '/media/x.png', ogOverride: true, homeTitle: 'T', description: 'M', logo: '/media/l.png', favicon: '/media/f.png', contactEmail: 'n@e.co' });
  });
  it('hash is stable regardless of key order and changes with content', () => { expect(settingsHash({ a: 1, b: { c: 2, d: 3 } })).toBe(settingsHash({ b: { d: 3, c: 2 }, a: 1 })); expect(settingsHash({ a: 1 })).not.toBe(settingsHash({ a: 2 })); expect(settingsHash({})).toMatch(/^[0-9a-f]{16}$/); });
  it('reads fallback values from environment variables', () => { expect(envSettings({ SITE_NAME: 'N', CONTACT_EMAIL: 'a@b.co', OTHER: 'x' })).toEqual({ brandName: 'N', contactEmail: 'a@b.co' }); });
  it('detects the favicon type from the file name', () => { expect(faviconType('/a.svg')).toBe('image/svg+xml'); expect(faviconType('/media/2026/x-f.png?v=2')).toBe('image/png'); expect(faviconType('/favicon.ico')).toBe('image/x-icon'); expect(faviconType('https://x.example/f')).toBe('image/png'); });
});
