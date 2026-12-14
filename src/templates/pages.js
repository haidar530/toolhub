import { site } from '../config/site.config.js';
import { categories, categoryById } from '../config/categories.js';
import { tools, toolBySlug, publishedTools, publishedInCategory, isPublished } from '../config/tools.registry.js';
import { prioritySlugs } from '../config/priority.js';
import { esc, abs, icon, adSlot, breadcrumbs, faqHtml, toolCard, categoryCard, page } from './html.js';
import { toolContent } from '../content/tool-content.js';
import { tips } from '../content/tool-content/tips.js';
import { categoryContent } from '../content/category-content.js';
import { legalPages } from '../content/legal.js';
import { heroArt } from './hero-art.js';
import demos from '../content/demo-data.json' with { type: 'json' };

const list = (a) => (a?.length ? `<ul>${a.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>` : '');
const kb = (n) => (n >= 1048576 ? `${(n / 1048576).toFixed(2)} MB` : `${Math.round(n / 1024 * 10) / 10} KB`);
const catOg = (cat) => (cat && !site.ogOverride ? { image: `/images/og/${cat.slug}.jpg`, imageAlt: `${cat.name} on ${site.name}: ${cat.short}` } : {});
export function demoFigure(slug) {
  const d = demos[slug]; if (!d) return '';
  const alpha = slug === 'image-background-remover', fig = (x, alt, label) => `<figure class="ba-item${alpha && label === 'After' ? ' ba-alpha' : ''}"><img src="${esc(x.file)}" alt="${esc(alt)}" width="${x.width}" height="${x.height}" loading="lazy" decoding="async"><figcaption><strong>${label}</strong></figcaption></figure>`;
  const sizes = d.bytes && slug === 'image-compressor' ? `<p class="ba-sizes">Real file sizes: <strong>${kb(d.bytes.before)}</strong> before, <strong>${kb(d.bytes.after)}</strong> after (${Math.round((1 - d.bytes.after / d.bytes.before) * 100)}% smaller).</p>` : '';
  return `<h2>See an example</h2><div class="ba">${fig(d.before, d.beforeAlt, 'Before')}${fig(d.after, d.afterAlt, 'After')}</div>${sizes}<p class="hint">${esc(d.note)} Results on your own files will differ.</p>`;
}
const itemList = (name, url, list) => ({ '@context': 'https://schema.org', '@type': 'CollectionPage', name, url: abs(url), mainEntity: { '@type': 'ItemList', numberOfItems: list.length, itemListElement: list.map((t, i) => ({ '@type': 'ListItem', position: i + 1, name: t.name, url: abs(t.url) })) } });
const paras = (a) => (a || []).map((p) => `<p>${esc(p)}</p>`).join('');

export function homeFaqs() {
  return [
    ['Are the tools really free?', `Yes. Every tool on ${site.name} is free to use and no account is required. The site is intended to be supported by advertising in the future.`],
    ['Do I need to create an account?', 'No. There is no registration or login. Tools open and work immediately.'],
    ['Are my files uploaded to a server?', 'Most tools process files inside your browser using built-in browser features, so the file stays on your device. Each tool page states how that tool works. Tools that need a browser feature backed by an online service, such as some speech recognition implementations, say so on their page.'],
    ['Do the tools work on phones and tablets?', 'Yes, the layout adapts to small screens. Very large files or heavy tools such as OCR may be slow on older phones because processing uses your own device.'],
    ['Why is a tool I expected missing?', 'A tool appears only after it is implemented and has passed its tests. Missing tools are still being built or have a documented technical limitation.'],
    ['How accurate are the calculators?', 'They use documented formulas and are tested, but financial and health results are estimates for general information. They are not professional advice.'],
  ];
}

export function homePage({ assets, articles }) {
  const pub = publishedTools();
  const featured = prioritySlugs.map((s) => toolBySlug[s]).filter((t) => t && isPublished(t)).slice(0, 8);
  const fallback = pub.filter((t) => !featured.includes(t)).slice(0, Math.max(0, 8 - featured.length));
  const feat = [...featured, ...fallback];
  const faqs = homeFaqs();
  const art = articles.slice(0, 3);
  const body = `
<section class="hero"><div class="container hero-grid"><div>
<h1>All Your Everyday Online Tools in One Place</h1>
<p class="lead">Free, fast and easy-to-use online tools for images, PDFs, text, calculations, design, SEO and more.</p>
<form class="search-box" role="search" action="/tools/" method="get" data-hero-search><label class="sr-only" for="hero-q">Search ${pub.length} tools</label><input id="hero-q" name="q" type="text" autocomplete="off" autocapitalize="off" spellcheck="false" enterkeyhint="search" placeholder="Search tools, e.g. compress image, merge PDF…" role="combobox" aria-expanded="false" aria-haspopup="listbox" aria-autocomplete="list" aria-controls="hero-suggest"><button class="btn btn-primary" type="submit">${icon('search')} Search</button><ul class="suggest results" id="hero-suggest" role="listbox" hidden></ul></form>
<div class="chips" role="group" aria-label="Suggested searches">${['compress image','pdf','qr code','password','word counter','convert'].map((q) => `<a class="chip" href="/tools/?q=${encodeURIComponent(q)}">${esc(q)}</a>`).join('')}</div>
<ul class="trust"><li>${icon('badge-check')} Free to use</li><li>${icon('user-x')} No registration</li><li>${icon('smartphone')} Works on desktop, tablet and phone</li><li>${icon('shield-check')} Files stay in your browser for local tools</li></ul>
</div><div class="hero-art">${heroArt}</div></div></section>
${adSlot('homeBelowHero')}
<section class="section"><div class="container"><div class="section-head"><div><h2>Featured tools</h2><p>Handy tools to get started. <a href="/tools/">Browse all ${pub.length} tools</a>.</p></div></div>
${feat.length ? `<div class="grid grid-tools">${feat.map(toolCard).join('')}</div>` : '<div class="empty">Tools are being added. Check back soon.</div>'}</div></section>
<section class="section" style="padding-top:0"><div class="container"><div class="section-head"><div><h2>Explore tools by category</h2><p>Nine categories, from images to developer utilities.</p></div></div><div class="grid grid-cats">${categories.map(categoryCard).join('')}</div></div></section>
${adSlot('homeBetweenSections')}
<section class="section" style="padding-top:0"><div class="container"><div class="section-head"><h2>Why use ${esc(site.name)}</h2></div><div class="benefits">
${[['badge-dollar-sign','Free access','All tools are free to use, with no paywall for any feature.'],['user-x','No mandatory registration','Open a tool and use it. No account or email is needed.'],['smartphone','Mobile-friendly','Responsive layouts with touch-friendly controls.'],['globe','Convenient browser-based tools','Nothing to install. Works in modern browsers.'],['lock','Local file processing where supported','Most file tools run on your device; each page explains how its tool works.']].map(([i,h,p]) => `<div class="card benefit"><span class="ico-badge">${icon(i)}</span><h3>${esc(h)}</h3><p>${esc(p)}</p></div>`).join('')}</div></div></section>
${art.length ? `<section class="section" style="padding-top:0"><div class="container"><div class="section-head"><div><h2>Helpful articles</h2><p>Guides and tutorials for the tools.</p></div><a href="/blog/">All articles</a></div><div class="grid grid-articles">${art.map(articleCard).join('')}</div></div></section>` : ''}
<section class="section" style="padding-top:0"><div class="container prose"><h2>Frequently asked questions</h2>${faqHtml(faqs)}</div></section>`;
  const ld = [
    { '@context': 'https://schema.org', '@type': 'WebSite', name: site.name, url: abs('/'), description: site.description, potentialAction: { '@type': 'SearchAction', target: { '@type': 'EntryPoint', urlTemplate: abs('/tools/?q={search_term_string}') }, 'query-input': 'required name=search_term_string' } },
    { '@context': 'https://schema.org', '@type': 'Organization', name: site.name, url: abs('/'), logo: abs(site.schemaLogo || site.logo), email: site.contactEmail, ...(Object.values(site.social).some(Boolean) ? { sameAs: Object.values(site.social).filter(Boolean) } : {}) },
    { '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: faqs.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })) },
  ];
  return page({ title: site.homeTitle || `${site.name} – Free Online Tools for Images, PDFs, Text and More`, description: site.description, path: '/', body, assets, current: '/', ld });
}

const fmtDate = (d) => (d ? new Date(d + 'T00:00:00Z').toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric', timeZone: 'UTC' }) : '');
export function articleCard(a, { featured = false } = {}) {
  const thumb = a.image ? `<img src="${esc(a.image)}" alt="${esc(a.imageAlt)}" width="${a.imageW}" height="${a.imageH}" loading="lazy" decoding="async">` : icon(a.icon || 'book-open');
  return `<a class="card article-card${featured ? ' article-featured' : ''}" href="/blog/${esc(a.slug)}/"><div class="thumb${a.image ? ' has-img' : ''}">${thumb}</div><div class="body"><div class="meta"><span class="badge">${esc(a.category)}</span>${a.hidden ? `<span class="badge badge-warn">${a.scheduled ? 'Scheduled' : 'Draft'}</span>` : ''}</div><h3>${esc(a.title)}</h3><p>${esc(a.description)}</p><div class="meta muted">${a.published ? `<time datetime="${esc(a.published)}">${esc(fmtDate(a.published))}</time> · ` : ''}${a.readingMinutes} min read</div></div></a>`;
}

export function allToolsPage({ assets }) {
  const pub = publishedTools();
  const bc = breadcrumbs([{ name: 'Home', url: '/' }, { name: 'All Tools', url: '/tools/' }]);
  const body = `<div class="container">${bc.html}<div class="page-head"><h1>All Tools</h1><p class="lead">Search and filter every available tool. Currently <strong data-count>${pub.length}</strong> ${pub.length === 1 ? 'tool is' : 'tools are'} published.</p></div>
<div class="tools-bar"><form class="search-box" role="search"><label class="sr-only" for="dir-q">Search all tools</label><input id="dir-q" type="search" placeholder="Search by name, keyword or category…" autocomplete="off" data-dir-search></form></div>
<div class="filters" role="group" aria-label="Filter by category"><button class="chip" type="button" data-cat="" aria-pressed="true">All</button>${categories.map((c) => `<button class="chip" type="button" data-cat="${c.id}" aria-pressed="false">${esc(c.name)} (${publishedInCategory(c.id).length})</button>`).join('')}</div>
<p class="sr-only" role="status" aria-live="polite" data-dir-live></p>
<h2 class="sr-only">Tools</h2><div class="grid grid-tools" data-dir-grid>${pub.map((t) => toolCard(t).replace('<a class="card', `<a data-cat="${t.category}" data-text="${esc((t.name + ' ' + t.keywords.join(' ') + ' ' + categoryById[t.category].name).toLowerCase())}" class="card`)).join('')}</div>
<div class="empty" data-dir-empty hidden>No tools match your search. Try a shorter word such as “pdf” or “image”, or clear the filter.</div></div>`;
  return page({ title: 'All Online Tools – Searchable Directory', description: `Browse and search all ${pub.length} free online tools: images, PDFs, calculators, text, SEO, design, business, utility and developer tools.`, path: '/tools/', body, assets, current: '/tools/', ld: [bc.ld, itemList(`All ${site.name} tools`, '/tools/', pub)] });
}

export function categoryPage(cat, { assets, articles }) {
  const list_ = publishedInCategory(cat.id);
  const cc = categoryContent[cat.id] || {};
  const bc = breadcrumbs([{ name: 'Home', url: '/' }, { name: 'All Tools', url: '/tools/' }, { name: cat.name, url: `/${cat.slug}/` }]);
  const rel = articles.filter((a) => a.categoryId === cat.id).slice(0, 3);
  const others = categories.filter((c) => c.id !== cat.id).slice(0, 4);
  const body = `<div class="container">${bc.html}<div class="page-head"><div class="tool-head" style="padding:0"><span class="ico-badge">${icon(cat.icon)}</span><div><h1>${esc(cat.name)}</h1><p class="lead">${esc(cat.intro)}</p></div></div></div>
<div class="tools-bar"><form class="search-box" role="search"><label class="sr-only" for="cat-q">Search in ${esc(cat.name)}</label><input id="cat-q" type="search" placeholder="Search in ${esc(cat.name)}…" autocomplete="off" data-dir-search></form></div>
<p class="muted">${list_.length} ${list_.length === 1 ? 'tool' : 'tools'} available in this category.</p>
${list_.length ? `<h2 class="sr-only">Tools</h2><div class="grid grid-tools" data-dir-grid>${list_.map((t) => toolCard(t).replace('<a class="card', `<a data-text="${esc((t.name + ' ' + t.keywords.join(' ')).toLowerCase())}" class="card`)).join('')}</div><div class="empty" data-dir-empty hidden>No tools in this category match your search.</div>` : '<div class="empty">Tools in this category are still being built and tested.</div>'}
${adSlot('homeBetweenSections')}
<section class="section prose"><h2>About ${esc(cat.name.toLowerCase())}</h2>${paras(cc.about)}<h2>Good to know</h2>${list(cat.info)}${cc.faq ? `<h2>Frequently asked questions</h2>${faqHtml(cc.faq)}` : ''}</section>
${rel.length ? `<section class="section" style="padding-top:0"><h2>Related articles</h2><div class="grid grid-articles">${rel.map(articleCard).join('')}</div></section>` : ''}
<section class="section" style="padding-top:0"><h2>Related categories</h2><div class="grid grid-cats">${others.map(categoryCard).join('')}</div></section></div>`;
  const ld = [bc.ld, itemList(`${cat.name} on ${site.name}`, `/${cat.slug}/`, list_)];
  if (cc.faq) ld.push({ '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: cc.faq.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })) });
  return page({ title: `Free Online ${cat.name}`, description: `${cat.short} ${list_.length ? `${list_.length} free ${list_.length === 1 ? 'tool' : 'tools'} available.` : ''}`.trim(), path: `/${cat.slug}/`, body, assets, ld, current: '', og: catOg(cat) });
}

export function toolPage(t, { assets, articles }) {
  const cat = categoryById[t.category];
  const c = toolContent[t.slug];
  if (!c) throw new Error(`Missing tool content for published tool: ${t.slug}`);
  const bc = breadcrumbs([{ name: 'Home', url: '/' }, { name: cat.name, url: `/${cat.slug}/` }, { name: t.name, url: t.url }]);
  const related = t.related.map((s) => toolBySlug[s]).filter((x) => x && isPublished(x));
  const relArticles = articles.filter((a) => a.tools?.includes(t.slug)).slice(0, 3);
  // same-category tools that are not already listed as related; rotates by position so every tool gets inbound links
  const sameCat = publishedInCategory(t.category).filter((x) => x.slug !== t.slug && !related.includes(x)), at = sameCat.findIndex((x) => x.n > t.n);
  const more = [...sameCat.slice(at < 0 ? 0 : at), ...sameCat.slice(0, at < 0 ? 0 : at)].slice(0, 4);
  const sec = (h, inner) => (inner ? `<h2>${esc(h)}</h2>${inner}` : '');
  const content = [
    sec(`What the ${t.name} does`, paras(c.what)),
    sec('How to use it', c.how?.length ? `<ol>${c.how.map((x) => `<li>${esc(x)}</li>`).join('')}</ol>` : ''),
    demoFigure(t.slug),
    sec('Practical examples', list(c.examples)),
    sec('Supported formats', c.formats ? `<p>${esc(c.formats)}</p>` : ''),
    sec('Features', list(c.features)),
    sec('Tips for best results', list(tips[t.slug])),
    sec('Limitations', list(c.limits)),
    sec('Privacy', paras([c.privacy])),
    c.formulas ? sec('Formula and assumptions', paras(c.formulas)) : '',
    sec('Frequently asked questions', faqHtml(c.faq)),
    more.length ? `<h2>More ${esc(cat.name.toLowerCase())}</h2><ul class="more-tools">${more.map((m) => `<li><a href="${esc(m.url)}">${esc(m.name)}</a> – ${esc(m.description)}</li>`).join('')}</ul>` : '',
  ].join('');
  const body = `<div class="container">${bc.html}
<div class="tool-head"><span class="ico-badge">${icon(t.icon)}</span><div><h1>${esc(c.h1 || t.name)}</h1><p>${esc(c.intro || t.description)}</p></div></div>
<section class="card tool-surface" id="tool-root" data-tool="${esc(t.slug)}" aria-label="${esc(t.name)}"><div class="tool-loading"><div class="spinner" role="status"></div><span>Loading tool…</span></div><noscript><p class="status warn">${icon('triangle-alert')}<span>This tool needs JavaScript to run in your browser.</span></p></noscript></section>
${adSlot('toolBelowResults')}
<div class="tool-content"><article class="prose">${content}${adSlot('toolContent')}</article>
<aside class="card side-box" aria-label="Related">${related.length ? `<h2>Related tools</h2><ul>${related.map((r) => `<li><a href="${esc(r.url)}">${icon(r.icon)} ${esc(r.name)}</a></li>`).join('')}</ul>` : ''}${relArticles.length ? `<h2 style="margin-top:1rem">Related articles</h2><ul>${relArticles.map((a) => `<li><a href="/blog/${esc(a.slug)}/">${esc(a.title)}</a></li>`).join('')}</ul>` : ''}<h2 style="margin-top:1rem">More ${esc(cat.name.toLowerCase())}</h2><p style="margin:0"><a href="/${cat.slug}/">See all ${esc(cat.name)}</a></p></aside></div></div>`;
  const ld = [bc.ld, { '@context': 'https://schema.org', '@type': 'WebApplication', name: t.name, url: abs(t.url), description: t.description, applicationCategory: 'UtilitiesApplication', isAccessibleForFree: true, inLanguage: 'en', operatingSystem: 'Any (modern web browser)', browserRequirements: t.browser, offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' } }];
  if (c.faq?.length) ld.push({ '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: c.faq.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })) });
  return page({ title: c.title || `${t.name} – Free Online Tool`, description: c.meta || t.description, path: t.url, body, assets: { ...assets, extraScripts: [assets.toolPage] }, ld, current: '', og: catOg(categoryById[t.category]) });
}

export function blogIndex({ assets, articles, includeDrafts }) {
  const bc = breadcrumbs([{ name: 'Home', url: '/' }, { name: 'Blog', url: '/blog/' }]);
  const feat = articles.find((a) => a.featured) || articles[0], rest = articles.filter((a) => a !== feat);
  const cats = categories.filter((c) => articles.some((a) => a.categoryId === c.id));
  const body = `<div class="container">${bc.html}<div class="page-head"><h1>Blog</h1><p class="lead">Guides and tutorials for getting more out of the tools.</p></div>
${includeDrafts ? '<p class="status warn">Preview build: unpublished drafts are shown. They are not part of the live site or sitemap.</p>' : ''}
${articles.length ? `${cats.length > 1 ? `<nav class="chips" aria-label="Article categories">${cats.map((c) => `<a class="chip" href="#cat-${esc(c.id)}">${esc(c.name)}</a>`).join('')}</nav>` : ''}
<div class="blog-feature">${articleCard(feat, { featured: true })}</div>
${cats.map((c) => { const list = rest.filter((a) => a.categoryId === c.id); return list.length ? `<section id="cat-${esc(c.id)}" class="blog-cat"><h2>${esc(c.name)}</h2><div class="grid grid-articles">${list.map((a) => articleCard(a)).join('')}</div></section>` : ''; }).join('')}`
  : '<div class="empty"><p><strong>No published articles yet.</strong></p><p>Guides are being reviewed for accuracy before publication.</p><p><a href="/tools/">Browse the tools</a> in the meantime.</p></div>'}</div>`;
  const ld = [bc.ld];
  if (articles.length && !includeDrafts) ld.push({ '@context': 'https://schema.org', '@type': 'CollectionPage', name: `${site.name} Blog`, url: abs('/blog/'), hasPart: articles.map((a) => ({ '@type': 'Article', headline: a.title, url: abs(`/blog/${a.slug}/`) })) });
  return page({ title: 'Blog – Guides and Tutorials', description: 'Guides and tutorials for compressing images, working with PDFs, QR codes, passwords, SEO files and more.', path: '/blog/', body, assets, current: '/blog/', ld, noindex: !articles.length || includeDrafts });
}

export function articlePage(a, { assets, articles }) {
  const bc = breadcrumbs([{ name: 'Home', url: '/' }, { name: 'Blog', url: '/blog/' }, { name: a.title, url: `/blog/${a.slug}/` }]);
  const rel = (a.tools || []).map((s) => toolBySlug[s]).filter((x) => x && isPublished(x));
  const more = articles.filter((x) => x.slug !== a.slug).sort((x, y) => (y.categoryId === a.categoryId) - (x.categoryId === a.categoryId)).slice(0, 3);
  const toc = a.toc.length > 2 ? `<nav class="card toc" aria-label="Table of contents"><strong>Contents</strong><ol>${a.toc.map((t) => `<li><a href="#${esc(t.id)}">${esc(t.text)}</a></li>`).join('')}</ol></nav>` : '';
  const fig = a.image ? `<figure class="article-hero"><img src="${esc(a.image)}" alt="${esc(a.imageAlt)}" width="${a.imageW}" height="${a.imageH}" decoding="async" fetchpriority="high">${a.imageCaption ? `<figcaption>${esc(a.imageCaption)}</figcaption>` : ''}</figure>` : '';
  const url = `/blog/${a.slug}/`, shareTitle = encodeURIComponent(a.title);
  const body = `<div class="container">${bc.html}<article class="prose article" style="margin:0 auto 2rem"><div class="meta" style="margin-bottom:.6rem"><span class="badge">${esc(a.category)}</span>${a.hidden ? `<span class="badge badge-warn">${a.scheduled ? 'SCHEDULED' : 'DRAFT'} – not published</span>` : ''}</div>
<h1>${esc(a.title)}</h1><p class="lead muted">${esc(a.description)}</p>
<p class="byline muted">${a.published ? `<time datetime="${esc(a.published)}">${esc(fmtDate(a.published))}</time> · ` : ''}${a.updated ? `Updated <time datetime="${esc(a.updated)}">${esc(fmtDate(a.updated))}</time> · ` : ''}${a.readingMinutes} min read</p>
${fig}${toc}
${a.html}
${rel.length ? `<h2 id="try-the-tools">Try the tools</h2><div class="grid grid-tools">${rel.map(toolCard).join('')}</div>` : ''}
${more.length ? `<h2 id="more-articles">More articles</h2><div class="grid grid-articles">${more.map((x) => articleCard(x)).join('')}</div>` : ''}
<p><a class="chip" target="_blank" rel="noopener" href="https://www.pinterest.com/pin/create/button/?url=${encodeURIComponent(abs(url))}&description=${shareTitle}">Save to Pinterest</a></p></article></div>`;
  const ld = [bc.ld];
  if (!a.hidden) ld.push({ '@context': 'https://schema.org', '@type': 'Article', headline: a.title, description: a.description, datePublished: a.published, ...(a.updated ? { dateModified: a.updated } : {}), ...(a.image ? { image: [abs(a.image)] } : {}), mainEntityOfPage: abs(url), wordCount: a.words, ...(a.keywords.length ? { keywords: a.keywords.join(', ') } : {}), author: { '@type': 'Organization', name: site.name, url: abs('/') }, publisher: { '@type': 'Organization', name: site.name, url: abs('/'), logo: { '@type': 'ImageObject', url: abs(site.logo) } } });
  const extraHead = a.published && !a.hidden ? `<meta property="article:published_time" content="${esc(a.published)}">${a.updated ? `<meta property="article:modified_time" content="${esc(a.updated)}">` : ''}<meta property="article:section" content="${esc(a.category)}">` : '';
  return page({ title: a.seoTitle || a.title, description: a.description, path: url, body, assets, ld, current: '/blog/', ogType: 'article', noindex: a.hidden || a.noindex, canonical: a.canonical || undefined, extraHead, og: { ...(a.image ? { image: a.image, imageAlt: a.imageAlt, ...(a.imageW === 1200 && a.imageH === 630 ? {} : { noSize: true }) } : {}), pinImage: a.image || '/images/pin-default.png' } });
}

// Legal/info pages: text is escaped first; [label](/internal-path/) and [label](mailto:...) become links; the plain contact email becomes a mailto link.
const EXT = 'https:\\/\\/(?:policies\\.google\\.com|adssettings\\.google\\.com|www\\.cloudflare\\.com)\\/[^)\\s]*|https:\\/\\/adssettings\\.google\\.com';
const rich = (t) => esc(t).replace(new RegExp(`\\[([^\\]]+)\\]\\((\\/[^)\\s]*|mailto:[^)\\s]*|${EXT})\\)`, 'g'), (_, label, url) => (url.startsWith('https:') ? `<a href="${url}" rel="noopener noreferrer" target="_blank">${label}</a>` : `<a href="${url}">${label}</a>`));
const richMail = (html) => html.replace(new RegExp(`(?<![:>\\w@.-])${esc(site.contactEmail).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`, 'g'), `<a href="mailto:${esc(site.contactEmail)}">${esc(site.contactEmail)}</a>`);
const richParas = (a) => (a || []).map((t) => `<p>${richMail(rich(t))}</p>`).join('');
const richList = (a) => (a?.length ? `<ul>${a.map((t) => `<li>${richMail(rich(t))}</li>`).join('')}</ul>` : '');
export function legalPage(key, { assets }) {
  const p = legalPages[key];
  const bc = breadcrumbs([{ name: 'Home', url: '/' }, { name: p.title, url: `/${key}/` }]);
  const upd = p.updated ? `<p class="muted"><strong>Last updated:</strong> <time datetime="${esc(p.updated)}">${esc(fmtDate(p.updated))}</time></p>` : '';
  const draft = p.draft ? `<p class="status warn">${icon('triangle-alert')}<span><strong>Draft for owner review.</strong> This text was prepared as a starting point and is not legal advice. Review it (ideally with a qualified professional) before launch.</span></p>` : '';
  const copyBlock = `<div class="status info" style="margin-bottom:1.5rem;display:flex;flex-wrap:wrap;align-items:center;gap:.6rem;overflow-wrap:anywhere"><span>Email: <strong id="contact-email" style="user-select:all">${esc(site.contactEmail)}</strong></span> <button type="button" class="btn btn-secondary btn-sm" data-copy-text="${esc(site.contactEmail)}">Copy email address</button> <span class="muted" role="status" aria-live="polite" data-copy-status></span></div>`;
  const body = `<div class="container">${bc.html}<div class="page-head"><h1>${esc(p.title)}</h1>${p.intro ? `<p class="lead muted">${richMail(rich(p.intro))}</p>` : ''}${upd}${draft}</div>${key === 'contact' ? copyBlock : ''}<div class="prose">${p.sections.map((s) => `<h2>${esc(s.h)}</h2>${richParas(s.p)}${richList(s.ul)}${richParas(s.after)}`).join('')}</div></div>`;
  return page({ title: p.title, description: p.description, path: `/${key}/`, body, assets, ld: [bc.ld] });
}

export function notFoundPage({ assets }) {
  const body = `<div class="container"><div class="page-head" style="text-align:center;padding:4rem 0"><h1>Page not found</h1><p class="lead" style="margin:0 auto 1.5rem">The page you are looking for does not exist or has moved.</p><div class="actions" style="justify-content:center"><a class="btn btn-primary" href="/">Go to homepage</a><a class="btn btn-secondary" href="/tools/">Browse all tools</a></div></div></div>`;
  return page({ title: 'Page not found', description: 'The page you requested could not be found.', path: '/404.html', body, assets, noindex: true });
}

// ---- CMS: page shell (header, footer, CSS) that Pages Functions fill with blog content, and the admin dashboard page.
export function cmsShell({ assets, S }) {
  return page({ title: S.title, description: S.desc, path: '/blog/', body: 'ZZBODYZZ', assets, current: '/blog/', ld: [], ogType: 'ZZOGTYPEZZ', canonical: S.canon, extraHead: 'ZZEXTRAZZ', og: { image: S.img, imageAlt: 'ZZALTZZ' } });
}
export function adminPage({ assets, adminAssets }) {
  const body = `<div class="container admin-wrap"><h1>Admin dashboard</h1><div id="admin-root" aria-live="polite"><p class="muted">Loading the dashboard…</p></div><noscript><p class="status warn">The dashboard needs JavaScript.</p></noscript></div>`;
  return page({ title: 'Admin dashboard', description: 'Private administration area.', path: '/admin/', body, assets: { ...assets, extraScripts: [adminAssets.js] }, noindex: true, extraHead: `<link rel="stylesheet" href="${adminAssets.css}">` });
}

export function loginPage({ assets, adminAssets }) {
  const body = `<div class="container admin-wrap" style="max-width:30rem"><h1>Admin sign-in</h1><div id="login-root" aria-live="polite"><p class="muted">Loading…</p></div><noscript><p class="status warn">Signing in needs JavaScript.</p></noscript></div>`;
  return page({ title: 'Admin sign-in', description: 'Private administration area.', path: '/admin-login/', body, assets: { ...assets, extraScripts: [adminAssets.login] }, noindex: true, extraHead: `<link rel="stylesheet" href="${adminAssets.css}">` });
}
export function authSetupPage({ assets, adminAssets }) {
  const body = `<div class="container admin-wrap" style="max-width:46rem"><h1>Create admin sign-in credentials</h1><p class="muted">This page works entirely inside your browser. It makes no network requests and stores nothing.</p><div id="setup-root" aria-live="polite"><p class="muted">Loading…</p></div><noscript><p class="status warn">This page needs JavaScript.</p></noscript></div>`;
  return page({ title: 'Create admin credentials', description: 'Private setup page.', path: '/auth-setup/', body, assets: { ...assets, extraScripts: [adminAssets.setup] }, noindex: true, extraHead: `<link rel="stylesheet" href="${adminAssets.css}">` });
}
