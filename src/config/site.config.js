// Central site configuration. Rebrand by editing this file (and public/images/logo.svg, public/favicon.svg).
// "ToolHub" is a TEMPORARY development name; availability as a brand / trademark has NOT been checked.
export const site = {
  name: 'ToolHub',
  tagline: 'Free online tools for everyday tasks',
  description:
    'Free, fast and easy-to-use online tools for images, PDFs, text, calculations, design, SEO and more. No registration required.',
  logo: '/images/logo.svg',
  favicon: '/favicon.svg',
  appleTouchIcon: '/images/apple-touch-icon.png',
  defaultOgImage: '/images/og-default.png', // 1200x630 (generated at build time)
  pinterestImage: '/images/pin-default.png', // 1000x1500 (2:3, generated at build time)
  // Production origin used for canonical URLs, sitemap and Open Graph. Change when a custom domain is bought.
  domain: (typeof process !== 'undefined' && process.env && process.env.SITE_DOMAIN) || 'https://toolhub-5a1.pages.dev', // set the SITE_DOMAIN build variable in Cloudflare Pages to change it without editing code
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
export const siteTitle = (t) => (t ? t + site.seo.titleSuffix.replace('{name}', site.name) : `${site.name} – ${site.tagline}`);
