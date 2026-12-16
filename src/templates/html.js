// HTML template helpers. All dynamic values pass through esc() - no unsafe interpolation.
import fs from 'node:fs';
import path from 'node:path';
import { site, siteTitle } from '../config/site.config.js';
import { faviconType } from '../config/site-settings.js';
import { ads, adsActive } from '../config/ads.config.js';
import { categories } from '../config/categories.js';
import { publishedInCategory } from '../config/tools.registry.js';

// Kept for build.js compatibility: the Blog link is always shown now that the blog is served from the CMS.
let blogLive = true;
export const setBlogLive = (v) => { blogLive = !!v; };
export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const abs = (p) => (/^https?:/.test(p) ? p : site.domain.replace(/\/$/, '') + p);
export const json = (o) => JSON.stringify(o).replace(/</g, '\\u003c');

const iconCache = {};
/** Inside the header/footer brand link. The built-in logo already contains the brand name, so it is shown alone (with the name as alt text); a custom logo is shown with the name beside it. */
export function brandInner() {
  if (site.logoHasName) {
    const img = `<img class="brand-logo" src="${esc(site.logo)}" alt="${esc(site.name)}" width="163" height="48">`;
    return site.logoMobile ? `<picture><source media="(max-width:380px)" srcset="${esc(site.logoMobile)}">${img}</picture>` : img;
  }
  return `<img src="${esc(site.logo)}" alt="" width="34" height="34"><span>${esc(site.name)}</span>`;
}
export function icon(name, cls = 'icon') {
  if (!iconCache[name]) {
    const f = path.resolve('node_modules/lucide-static/icons', name + '.svg');
    const fb = path.resolve('node_modules/lucide-static/icons/wrench.svg');
    let svg = fs.readFileSync(fs.existsSync(f) ? f : fb, 'utf8');
    svg = svg.replace(/<!--[\s\S]*?-->/g, '').replace(/<svg[^>]*>/, (tag) => tag.replace(/\s(class|width|height)="[^"]*"/g, '')); // only on the <svg> tag: <rect width/height> must stay
    iconCache[name] = svg.replace(/\s+/g, ' ').replace(/> </g, '><').replace('<svg', '<svg aria-hidden="true" focusable="false"');
  }
  return iconCache[name].replace('<svg', `<svg class="${cls}"`);
}

export function adSlot(name) {
  if (!adsActive() || !ads.slots[name]) return '';
  return `<aside class="ad-slot" aria-label="Advertisement"><div class="ad-label">Advertisement</div><ins class="adsbygoogle" style="display:block" data-ad-client="${esc(ads.publisherId)}" data-ad-slot="${esc(ads.slots[name])}" data-ad-format="auto" data-full-width-responsive="true"></ins></aside>`;
}

export function breadcrumbs(items) {
  const lis = items.map((it, i) => (i === items.length - 1 ? `<li aria-current="page">${esc(it.name)}</li>` : `<li><a href="${esc(it.url)}">${esc(it.name)}</a></li>`)).join('');
  const ld = { '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: items.map((it, i) => ({ '@type': 'ListItem', position: i + 1, name: it.name, item: abs(it.url) })) };
  return { html: `<nav class="breadcrumbs" aria-label="Breadcrumb"><ol>${lis}</ol></nav>`, ld };
}

export const faqHtml = (faqs) => faqs?.length ? `<div class="faq">${faqs.map(([q, a]) => `<details><summary>${esc(q)}</summary><div><p>${esc(a)}</p></div></details>`).join('')}</div>` : '';

export function toolCard(t) {
  const cat = categories.find((c) => c.id === t.category);
  return `<a class="card tool-card" href="${esc(t.url)}"><span class="tool-card-top"><span class="ico-badge">${icon(t.icon)}</span>${cat ? `<span class="tag">${esc(cat.name.replace(/ Tools$/, ''))}</span>` : ''}</span><h3>${esc(t.name)}</h3><p>${esc(t.description)}</p><span class="tool-card-cta">Open tool ${icon('arrow-right')}</span></a>`;
}
export function categoryCard(c) {
  const n = publishedInCategory(c.id).length;
  return `<a class="card cat-card" href="/${esc(c.slug)}/"><span class="ico-badge">${icon(c.icon)}</span><h3>${esc(c.name)}</h3><p>${esc(c.short)}</p><span class="count">${n} ${n === 1 ? 'tool' : 'tools'} available</span></a>`;
}

const navCats = () => categories.map((c) => `<a href="/${c.slug}/">${icon(c.icon)} ${esc(c.name)}</a>`).join('');

export function header(current = '') {
  const cur = (p) => (current === p ? ' aria-current="page"' : '');
  return `<a class="skip-link" href="#main">Skip to main content</a>
<header class="site-header"><div class="container header-inner">
<a class="brand${site.logoHasName ? ' brand-logo-only' : ''}" href="/" aria-label="${esc(site.name)} home">${brandInner()}</a>
<nav class="nav" id="site-nav" aria-label="Main">
<a href="/"${cur('/')}>Home</a><a href="/tools/"${cur('/tools/')}>All Tools</a>
<div class="dropdown"><button class="nav-btn" type="button" aria-expanded="false" aria-haspopup="true" aria-controls="cat-menu">Categories <span class="chev">${icon('chevron-down')}</span></button><div class="dropdown-menu" id="cat-menu">${navCats()}</div></div>
<a href="/blog/"${cur('/blog/')}>Blog</a><a href="/about/"${cur('/about/')}>About</a><a href="/contact/"${cur('/contact/')}>Contact</a></nav>
<div class="header-actions">
<button class="icon-btn search-trigger" type="button" data-search-open aria-label="Search tools" aria-haspopup="dialog">${icon('search')}<span>Search tools</span><kbd>/</kbd></button>
<button class="icon-btn theme-toggle" type="button" data-theme-toggle aria-label="Toggle dark mode"><span class="sun">${icon('sun')}</span><span class="moon">${icon('moon')}</span></button>
<button class="icon-btn menu-toggle" type="button" data-menu-toggle aria-expanded="false" aria-controls="site-nav" aria-label="Open menu">${icon('menu')}</button>
</div></div></header>
<dialog class="search-dialog" id="search-dialog" aria-label="Search tools"><div class="search-panel"><label class="sr-only" for="search-input">Search tools</label><input id="search-input" type="text" autocomplete="off" autocapitalize="off" spellcheck="false" enterkeyhint="search" placeholder="Search tools, e.g. compress image, QR code…" role="combobox" aria-expanded="false" aria-haspopup="listbox" aria-autocomplete="list" aria-controls="search-results"><ul class="results" id="search-results" role="listbox"></ul><div class="sr-only" aria-live="polite" id="search-live"></div></div></dialog>`;
}

export function footer() {
  const socials = Object.entries(site.social).filter(([, v]) => v).map(([k, v]) => `<li><a href="${esc(v)}" rel="noopener me" target="_blank">${esc(k[0].toUpperCase() + k.slice(1))}</a></li>`).join('');
  return `<footer class="site-footer"><div class="container"><div class="footer-grid">
<div><a class="brand${site.logoHasName ? ' brand-logo-only' : ''}" href="/" aria-label="${esc(site.name)} home">${brandInner()}</a><p class="muted" style="margin-top:.8rem">${esc(site.description)}</p></div>
<div><h2>Quick links</h2><ul><li><a href="/">Home</a></li><li><a href="/tools/">All tools</a></li><li><a href="/blog/">Blog</a></li><li><a href="/about/">About us</a></li><li><a href="/contact/">Contact us</a></li>${socials}</ul></div>
<div><h2>Tool categories</h2><ul>${categories.map((c) => `<li><a href="/${c.slug}/">${esc(c.name)}</a></li>`).join('')}</ul></div>
<div><h2>Legal</h2><ul><li><a href="/privacy-policy/">Privacy Policy</a></li><li><a href="/terms-of-use/">Terms of Use</a></li><li><a href="/disclaimer/">Disclaimer</a></li></ul></div>
</div><div class="footer-bottom">© ${site.copyrightStart} ${esc(site.name)}. All rights reserved. Tools are provided as-is for general information; see the <a href="/disclaimer/">disclaimer</a>.</div></div></footer>`;
}

const themeBoot = `(function(){try{var t=localStorage.getItem('theme');if(!t){t=matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light'}document.documentElement.setAttribute('data-theme',t)}catch(e){}})();`;
export const themeBootScript = themeBoot;
/** A long page title keeps its full wording: when the brand suffix would push it past 70 characters it is left off (the brand is still in og:site_name and the header). */
const fitTitle = (full, title) => (full.length > 70 && title.length <= 70 ? title : full);

/** Full HTML document. assets = { css, main, extraScripts[] } */
export function page({ title, description, path: urlPath, body, assets, current = '', ld = [], og = {}, noindex = false, ogType = 'website', extraHead = '', canonical }) {
  const full = title.includes(site.name) || title === site.homeTitle ? title : siteTitle(title);
  const url = abs(canonical || urlPath);
  const image = abs(og.image || site.defaultOgImage);
  const pin = og.pinImage ? abs(og.pinImage) : abs(site.pinterestImage);
  const ldTags = ld.map((o) => `<script type="application/ld+json">${json(o)}</script>`).join('\n');
  return `<!doctype html>
<html lang="en" data-theme="light"><head>
<!-- Google Analytics -->
<script async src="https://www.googletagmanager.com/gtag/js?id=G-MYZXEXRZBJ"></script>
<script>
  window.dataLayer = window.dataLayer || [];
  function gtag(){dataLayer.push(arguments);}
  gtag('js', new Date());
  gtag('config', 'G-MYZXEXRZBJ');
</script>
<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(fitTitle(full, title))}</title>
<meta name="description" content="${esc(description)}">
<link rel="canonical" href="${esc(url)}">
${noindex ? '<meta name="robots" content="noindex,nofollow">' : '<meta name="robots" content="index,follow,max-image-preview:large">'}
<meta name="theme-color" content="${site.theme.light.primary}">
<link rel="icon" href="${esc(site.favicon)}" type="${faviconType(site.favicon)}">
${site.favicon === '/favicon.png' ? '<link rel="icon" href="/favicon.ico" sizes="any">' : ''}
<link rel="apple-touch-icon" href="${esc(site.appleTouchIcon)}">
<meta property="og:site_name" content="${esc(site.name)}"><meta property="og:type" content="${ogType}"><meta property="og:title" content="${esc(full)}"><meta property="og:description" content="${esc(description)}"><meta property="og:url" content="${esc(url)}"><meta property="og:image" content="${esc(image)}">${og.noSize ? '' : '<meta property="og:image:width" content="1200"><meta property="og:image:height" content="630">'}${(og.imageAlt || !og.image) ? `<meta property="og:image:alt" content="${esc(og.imageAlt || `${site.name}: ${site.tagline}`)}">` : ''}<meta property="og:locale" content="${site.seo.locale}">
<meta name="twitter:card" content="${site.seo.twitterCard}"><meta name="twitter:title" content="${esc(full)}"><meta name="twitter:description" content="${esc(description)}"><meta name="twitter:image" content="${esc(image)}">${og.imageAlt ? `<meta name="twitter:image:alt" content="${esc(og.imageAlt)}">` : ''}
${og.pinImage ? `<meta property="pinterest:image" content="${esc(pin)}">` : ''}
${site.pinterestVerification ? `<meta name="p:domain_verify" content="${esc(site.pinterestVerification)}">` : ''}
<meta name="pinterest-rich-pin" content="false">
<script>${themeBoot}</script>
<link rel="stylesheet" href="${assets.css}">
${extraHead}
${ldTags}
</head><body>
${header(current)}
<main id="main" tabindex="-1">${body}</main>
${footer()}
<script type="module" src="${assets.main}"></script>
${(assets.extraScripts || []).map((s) => `<script type="module" src="${s}"></script>`).join('')}
${adsActive() ? `<!-- Ads are enabled in ads.config.js: load the AdSense script via a consent-aware loader. -->` : ''}
</body></html>`;
}
