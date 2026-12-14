// Website settings that can be changed without touching the source code: brand name, tagline, logo, favicon, contact email, social links and default SEO values.
// Pure functions shared by the build (scripts/build.js), the admin API (Cloudflare Functions) and the tests. The primary DOMAIN is not a dashboard setting:
// it comes from the SITE_DOMAIN (build) / SITE_URL (runtime) environment variables so that it can never lock the admin out of the site.
export const SOCIAL_KEYS = ['pinterest', 'twitter', 'facebook', 'youtube', 'instagram', 'linkedin', 'tiktok'];
export const LIMITS = { brandName: 60, tagline: 120, seoTitle: 90, metaDescription: 200, contactEmail: 120, url: 300 };
const IMAGE_EXT = { logo: ['png', 'jpg', 'jpeg', 'webp', 'gif', 'avif', 'svg'], favicon: ['png', 'ico', 'svg', 'jpg', 'jpeg', 'webp', 'gif'], ogImage: ['png', 'jpg', 'jpeg', 'webp'] };
const LABEL = { brandName: 'Brand name', tagline: 'Tagline', logo: 'Logo', favicon: 'Favicon', contactEmail: 'Contact email', seoTitle: 'Default SEO title', metaDescription: 'Default meta description', ogImage: 'Default social sharing image' };
const TOP = ['brandName', 'tagline', 'logo', 'logoHasName', 'favicon', 'contactEmail', 'seoTitle', 'metaDescription', 'ogImage', 'social'];
const BAD_TEXT = /[\u0000-\u001f\u007f<>]/;

const text = (v) => String(v ?? '').replace(/\s+/g, ' ').trim();
/** A same-site path (/media/…, /images/…) or an https:// address of an image of an allowed type. */
function imageRef(v, kind) {
  if (/^https:\/\//i.test(v)) {
    let u; try { u = new URL(v); } catch { return 'is not a valid address'; }
    if (u.username || u.password || !u.hostname.includes('.')) return 'must be a normal https:// address';
    if (/[\s"'<>`\\]/.test(v) || v.length > LIMITS.url) return 'contains characters that are not allowed or is too long';
    return '';
  }
  if (!/^\/[A-Za-z0-9\/_.~%+-]+$/.test(v) || v.includes('//') || v.includes('..') || v.length > LIMITS.url) return 'must be a path on this site (for example /media/2026/logo.png) or an https:// address';
  const ext = v.split('?')[0].split('.').pop().toLowerCase();
  if (!IMAGE_EXT[kind].includes(ext)) return `must be one of: ${IMAGE_EXT[kind].join(', ')}`;
  return '';
}
const emailOk = (v) => v.length <= LIMITS.contactEmail && /^[^\s@<>"'`,;()\[\]\\]+@[^\s@<>"'`,;()\[\]\\]+\.[^\s@<>"'`,;()\[\]\\]{2,}$/.test(v);
function socialOk(v) { try { const u = new URL(v); return u.protocol === 'https:' && !u.username && !u.password && u.hostname.includes('.') && v.length <= 200 && !/[\s"'<>`\\]/.test(v); } catch { return false; } }

/** Validate and normalise settings. Empty values mean “use the built-in default”. Returns { value, errors: [{ field, message }] }. */
export function validateSettings(input) {
  const errors = [], out = {}, raw = input && typeof input === 'object' && !Array.isArray(input) ? input : null;
  if (!raw) return { value: {}, errors: [{ field: '', message: 'Settings must be an object' }] };
  for (const k of Object.keys(raw)) if (!TOP.includes(k)) errors.push({ field: k, message: `Unknown setting “${k}”` });
  const str = (k, max) => { if (raw[k] == null || raw[k] === '') return null; if (typeof raw[k] !== 'string') { errors.push({ field: k, message: `${LABEL[k]} must be text` }); return null; } const v = text(raw[k]); if (!v) return null; if (v.length > max) { errors.push({ field: k, message: `${LABEL[k]} must be ${max} characters or fewer` }); return null; } if (BAD_TEXT.test(v)) { errors.push({ field: k, message: `${LABEL[k]} cannot contain < or > or control characters` }); return null; } return v; };
  for (const [k, max] of [['brandName', LIMITS.brandName], ['tagline', LIMITS.tagline], ['seoTitle', LIMITS.seoTitle], ['metaDescription', LIMITS.metaDescription]]) { const v = str(k, max); if (v) out[k] = v; }
  for (const k of ['logo', 'favicon', 'ogImage']) { if (raw[k] == null || raw[k] === '') continue; if (typeof raw[k] !== 'string') { errors.push({ field: k, message: `${LABEL[k]} must be text` }); continue; } const v = raw[k].trim(); const e = imageRef(v, k); if (e) errors.push({ field: k, message: `${LABEL[k]} ${e}` }); else out[k] = v; }
  if (raw.logoHasName != null && raw.logoHasName !== '' && raw.logoHasName !== false) { if (raw.logoHasName === true) out.logoHasName = true; else errors.push({ field: 'logoHasName', message: 'Logo option must be true or false' }); }
  if (raw.contactEmail != null && raw.contactEmail !== '') { const v = typeof raw.contactEmail === 'string' ? raw.contactEmail.trim() : ''; if (!emailOk(v)) errors.push({ field: 'contactEmail', message: 'Contact email is not a valid email address' }); else out.contactEmail = v; }
  if (raw.social != null) {
    if (typeof raw.social !== 'object' || Array.isArray(raw.social)) errors.push({ field: 'social', message: 'Social links must be an object' });
    else { const s = {}; for (const [k, v] of Object.entries(raw.social)) { if (!SOCIAL_KEYS.includes(k)) { errors.push({ field: `social.${k}`, message: `Unknown social network “${k}”` }); continue; } if (v == null || v === '') continue; const u = typeof v === 'string' ? v.trim() : ''; if (!socialOk(u)) errors.push({ field: `social.${k}`, message: `${k[0].toUpperCase() + k.slice(1)} link must be a full https:// address` }); else s[k] = u; } if (Object.keys(s).length) out.social = s; }
  }
  return { value: out, errors };
}

/** Normalise a domain/origin: adds https:// when missing, lower-cases, rejects paths, queries and credentials. Returns '' when empty; throws on invalid input. */
export function normalizeDomain(v) {
  let s = String(v ?? '').trim(); if (!s) return '';
  if (!/^[a-z][a-z0-9+.-]*:\/\//i.test(s)) s = 'https://' + s;
  let u; try { u = new URL(s); } catch { throw new Error(`“${v}” is not a valid website address`); }
  const local = u.hostname === 'localhost' || u.hostname === '127.0.0.1';
  if (u.protocol !== 'https:' && !(local && u.protocol === 'http:')) throw new Error(`The website address must start with https:// (got “${v}”)`);
  if (u.username || u.password || (u.pathname !== '/' && u.pathname !== '') || u.search || u.hash) throw new Error(`The website address must be just the domain, without a path (got “${v}”)`);
  if (!local && !u.hostname.includes('.')) throw new Error(`“${v}” does not look like a domain name`);
  return u.origin;
}
/** Like normalizeDomain but returns '' instead of throwing (used at runtime where an invalid variable must not break the site). */
export const safeDomain = (v) => { try { return normalizeDomain(v); } catch { return ''; } };

export const faviconType = (href) => { const e = String(href || '').split('?')[0].split('.').pop().toLowerCase(); return ({ svg: 'image/svg+xml', png: 'image/png', ico: 'image/x-icon', jpg: 'image/jpeg', jpeg: 'image/jpeg', webp: 'image/webp', gif: 'image/gif' })[e] || 'image/png'; };

/** Built-in brand name (the default used when no dashboard/env brand is set). */
export const DEFAULT_BRAND = 'ToolHubs24';
/** Earlier public/development brand names. A stored brand name equal to one of these is a leftover and must never override the current brand. */
export const LEGACY_BRANDS = ['AllToolsHub', 'ToolHub'];
/** Returns a copy of the settings without a brandName that is a legacy brand (non-destructive: nothing is deleted from D1 until the next Save). */
export function dropLegacyBrand(s) {
  if (!s || typeof s !== 'object') return s;
  const b = String(s.brandName || '').trim().toLowerCase();
  if (!b || !LEGACY_BRANDS.some((l) => l.toLowerCase() === b)) return s;
  const { brandName, ...rest } = s; return rest;
}

/** Apply validated settings to the `site` object (mutates it). */
export function applySiteSettings(site, s) {
  if (!s) return site;
  s = dropLegacyBrand(s);
  if (s.brandName) {
    site.name = s.brandName;
    // The built-in logo contains the name "ToolHubs24"; under another brand it must not claim that name, so only its icon is used and the new name is written beside it.
    if (s.brandName !== DEFAULT_BRAND && !s.logo && site.logoHasName && site.logoIcon) { site.logo = site.logoIcon; site.logoHasName = false; site.logoMobile = ''; site.schemaLogo = ''; }
  }
  if (s.tagline) site.tagline = s.tagline;
  if (s.metaDescription) site.description = s.metaDescription;
  if (s.seoTitle) site.homeTitle = s.seoTitle;
  if (s.logo) { site.logo = s.logo; site.logoHasName = s.logoHasName === true; site.logoMobile = ''; site.schemaLogo = ''; } // a custom logo is shown next to the brand name unless it already contains it
  if (s.favicon) site.favicon = s.favicon;
  if (s.contactEmail) site.contactEmail = s.contactEmail;
  if (s.ogImage) { site.defaultOgImage = s.ogImage; site.pinterestImage = s.ogImage; site.ogOverride = true; }
  if (s.social) site.social = { ...site.social, ...s.social };
  return site;
}

/** Fallback values from environment variables (used when no dashboard settings exist). */
export function envSettings(env = {}) {
  const raw = {}; const map = { SITE_NAME: 'brandName', SITE_TAGLINE: 'tagline', SITE_DESCRIPTION: 'metaDescription', CONTACT_EMAIL: 'contactEmail' };
  for (const [k, f] of Object.entries(map)) if (env[k]) raw[f] = env[k];
  return raw;
}

/** Small stable fingerprint of a settings object (compares “saved” with “published in the last build”). */
export function settingsHash(s) {
  const canon = (o) => (o && typeof o === 'object' ? '{' + Object.keys(o).sort().map((k) => JSON.stringify(k) + ':' + canon(o[k])).join(',') + '}' : JSON.stringify(o));
  const str = canon(s || {}); let a = 0x811c9dc5, b = 0x01000193;
  for (let i = 0; i < str.length; i++) { a ^= str.charCodeAt(i); a = Math.imul(a, 0x01000193) >>> 0; b = (Math.imul(b ^ str.charCodeAt(i), 0x85ebca6b) + i) >>> 0; }
  return a.toString(16).padStart(8, '0') + b.toString(16).padStart(8, '0');
}
export const SETTING_LABELS = LABEL;
