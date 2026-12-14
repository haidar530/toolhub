// Central site configuration (built-in defaults). Rebrand WITHOUT editing code: use Website Settings in the admin dashboard and the SITE_DOMAIN / SITE_* variables (see WEBSITE-SETTINGS.md).
// Editing this file still works for permanent changes (and public/images/logo.svg, public/favicon.svg).
import { applySiteSettings, envSettings, normalizeDomain, validateSettings, DEFAULT_BRAND } from './site-settings.js';
// "ToolHubs24" is the current public brand; availability as a brand / trademark has NOT been checked. Earlier names ("ToolHub", "AllToolsHub") are never applied from stored settings.
export const site = {
  name: DEFAULT_BRAND, // 'ToolHubs24' (src/config/site-settings.js); trademark and any custom domain are NOT checked/connected yet
  tagline: 'Free online tools for everyday tasks',
  description:
    'Free, fast and easy-to-use online tools for images, PDFs, text, calculations, design, SEO and more. No registration required.',
  logo: '/images/brand/toolhubs24-logo-600.png', // full logo (icon + ToolHubs24 wordmark), transparent; the 1200 px original is /images/brand/toolhubs24-logo.png
  logoMobile: '/images/brand/toolhubs24-icon-64.png', // icon-only version used on very small screens
  schemaLogo: '/images/brand/toolhubs24-icon-512.png', // square logo for structured data (Organization / publisher)
  logoIcon: '/images/brand/toolhubs24-icon-192.png', // used instead of the full logo when the brand name is changed in Website settings without uploading a new logo
  logoHasName: true, // the built-in logo already contains the brand name, so the name is not repeated as text beside it
  favicon: '/favicon.png', // /favicon.ico (16/32/48) is linked as well
  appleTouchIcon: '/images/apple-touch-icon.png',
  defaultOgImage: '/images/og-default.png', // 1200x630 (generated at build time)
  pinterestImage: '/images/pin-default.png', // 1000x1500 (2:3, generated at build time)
  // Production origin used for canonical URLs, sitemap and Open Graph. Change when a custom domain is bought.
  domain: 'https://toolhubs24.com', // permanent production domain; overridden by the SITE_DOMAIN build variable in Cloudflare Pages (no code change needed)
  contactEmail: 'frazhaidarrajpoot@gmail.com',
  social: {
    // Leave empty until real profiles exist. Empty values are not rendered.
    pinterest: '',
    twitter: '',
    facebook: '',
    youtube: '',
    instagram: '',
  },
  pinterestVerification: '', // content of <meta name="p:domain_verify"> once verified
  theme: {
    light: { primary: '#2563EB', secondary: '#1E40AF', bg: '#F8FAFC', card: '#FFFFFF', text: '#0F172A', muted: '#64748B', border: '#E2E8F0', success: '#16A34A', error: '#DC2626', warning: '#D97706' },
    dark: { primary: '#3B82F6', bg: '#0F172A', card: '#1E293B', surface: '#111827', text: '#F8FAFC', muted: '#94A3B8', border: '#334155' },
  },
  seo: { titleSuffix: ' | {name}', twitterCard: 'summary_large_image', locale: 'en_US' },
  copyrightStart: 2026,
  legalLastUpdated: '2026-12-10', // used for sitemap lastmod of the essential pages; each page also shows its own date (src/content/legal.js)
};


// ---- build-time overrides (Node only): SITE_DOMAIN, SITE_NAME/SITE_TAGLINE/SITE_DESCRIPTION/CONTACT_EMAIL, then the dashboard settings passed in by scripts/build.js
{
  const env = typeof process !== 'undefined' && process.env ? process.env : {};
  const d = normalizeDomain(env.SITE_DOMAIN); if (d) site.domain = d;
  const apply = (raw, where) => { const r = validateSettings(raw); if (r.errors.length) throw new Error(`Invalid ${where}: ${r.errors.map((e) => e.message).join('; ')}`); applySiteSettings(site, r.value); };
  apply(envSettings(env), 'SITE_* environment variables');
  if (env.SITE_SETTINGS_JSON) apply(JSON.parse(env.SITE_SETTINGS_JSON), 'dashboard settings');
}
export const siteTitle = (t) => (t ? t + site.seo.titleSuffix.replace('{name}', site.name) : site.homeTitle || `${site.name} – ${site.tagline}`);
