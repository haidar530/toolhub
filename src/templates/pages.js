import { site } from '../config/site.config.js';
import { categories, categoryById } from '../config/categories.js';
import { tools, toolBySlug, publishedTools, publishedInCategory, isPublished } from '../config/tools.registry.js';
import { prioritySlugs } from '../config/priority.js';
import { esc, abs, icon, adSlot, breadcrumbs, faqHtml, toolCard, categoryCard, page } from './html.js';
import { toolContent } from '../content/tool-content.js';
import { categoryContent } from '../content/category-content.js';
import { legalPages } from '../content/legal.js';

const list = (a) => (a?.length ? `<ul>${a.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>` : '');
const mailLink = (html) => html.split(esc(site.contactEmail)).join(`<a href="mailto:${esc(site.contactEmail)}">${esc(site.contactEmail)}</a>`);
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
<form class="search-box" role="search" action="/tools/" method="get" data-hero-search><label class="sr-only" for="hero-q">Search ${pub.length} tools</label><input id="hero-q" name="q" type="search" autocomplete="off" placeholder="Search tools, e.g. compress image, merge PDF…" aria-controls="hero-suggest"><button class="btn btn-primary" type="submit">${icon('search')} Search</button><ul class="suggest results" id="hero-suggest" role="listbox" hidden></ul></form>
<div class="chips" aria-label="Suggested searches">${['compress image','pdf','qr code','password','word counter','convert'].map((q) => `<a class="chip" href="/tools/?q=${encodeURIComponent(q)}">${esc(q)}</a>`).join('')}</div>
<ul class="trust"><li>${icon('badge-check')} Free to use</li><li>${icon('user-x')} No registration</li><li>${icon('smartphone')} Works on desktop, tablet and phone</li><li>${icon('shield-check')} Files stay in your browser for local tools</li></ul>
</div><div class="hero-art" aria-hidden="true">${['image','file-text','qr-code','calculator','palette','code'].map((i) => `<span>${icon(i)}</span>`).join('')}</div></div></section>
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
    { '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: faqs.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })) },
  ];
  return page({ title: `${site.name} – Free Online Tools for Images, PDFs, Text and More`, description: site.description, path: '/', body, assets, current: '/', ld });
}

export function articleCard(a) {
  return `<a class="card article-card" href="/blog/${esc(a.slug)}/"><div class="thumb">${icon(a.icon || 'book-open')}</div><div class="body"><div class="meta"><span class="badge">${esc(a.category)}</span>${a.draft ? '<span class="badge badge-warn">Draft</span>' : `<time datetime="${esc(a.published)}">${esc(a.published)}</time>`}</div><h3>${esc(a.title)}</h3><p class="muted" style="margin:0">${esc(a.description)}</p></div></a>`;
}

export function allToolsPage({ assets }) {
  const pub = publishedTools();
  const bc = breadcrumbs([{ name: 'Home', url: '/' }, { name: 'All Tools', url: '/tools/' }]);
  const body = `<div class="container">${bc.html}<div class="page-head"><h1>All Tools</h1><p class="lead">Search and filter every available tool. Currently <strong data-count>${pub.length}</strong> ${pub.length === 1 ? 'tool is' : 'tools are'} published.</p></div>
<div class="tools-bar"><form class="search-box" role="search"><label class="sr-only" for="dir-q">Search all tools</label><input id="dir-q" type="search" placeholder="Search by name, keyword or category…" autocomplete="off" data-dir-search></form></div>
<div class="filters" role="group" aria-label="Filter by category"><button class="chip" type="button" data-cat="" aria-pressed="true">All</button>${categories.map((c) => `<button class="chip" type="button" data-cat="${c.id}" aria-pressed="false">${esc(c.name)} (${publishedInCategory(c.id).length})</button>`).join('')}</div>
<p class="sr-only" role="status" aria-live="polite" data-dir-live></p>
<div class="grid grid-tools" data-dir-grid>${pub.map((t) => toolCard(t).replace('<a class="card', `<a data-cat="${t.category}" data-text="${esc((t.name + ' ' + t.keywords.join(' ') + ' ' + categoryById[t.category].name).toLowerCase())}" class="card`)).join('')}</div>
<div class="empty" data-dir-empty hidden>No tools match your search. Try a shorter word such as “pdf” or “image”, or clear the filter.</div></div>`;
  return page({ title: 'All Online Tools – Searchable Directory', description: `Browse and search all ${pub.length} free online tools: images, PDFs, calculators, text, SEO, design, business, utility and developer tools.`, path: '/tools/', body, assets, current: '/tools/', ld: [bc.ld] });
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
${list_.length ? `<div class="grid grid-tools" data-dir-grid>${list_.map((t) => toolCard(t).replace('<a class="card', `<a data-text="${esc((t.name + ' ' + t.keywords.join(' ')).toLowerCase())}" class="card`)).join('')}</div><div class="empty" data-dir-empty hidden>No tools in this category match your search.</div>` : '<div class="empty">Tools in this category are still being built and tested.</div>'}
${adSlot('homeBetweenSections')}
<section class="section prose"><h2>About ${esc(cat.name.toLowerCase())}</h2>${paras(cc.about)}<h2>Good to know</h2>${list(cat.info)}${cc.faq ? `<h2>Frequently asked questions</h2>${faqHtml(cc.faq)}` : ''}</section>
${rel.length ? `<section class="section" style="padding-top:0"><h2>Related articles</h2><div class="grid grid-articles">${rel.map(articleCard).join('')}</div></section>` : ''}
<section class="section" style="padding-top:0"><h2>Related categories</h2><div class="grid grid-cats">${others.map(categoryCard).join('')}</div></section></div>`;
  const ld = [bc.ld];
  if (cc.faq) ld.push({ '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: cc.faq.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })) });
  return page({ title: `${cat.name} – Free Online ${cat.name}`.replace('Free Online Image Tools', 'Free Online Image Tools'), description: `${cat.short} ${list_.length ? `${list_.length} free ${list_.length === 1 ? 'tool' : 'tools'} available.` : ''}`.trim(), path: `/${cat.slug}/`, body, assets, ld, current: '' });
}

export function toolPage(t, { assets, articles }) {
  const cat = categoryById[t.category];
  const c = toolContent[t.slug];
  if (!c) throw new Error(`Missing tool content for published tool: ${t.slug}`);
  const bc = breadcrumbs([{ name: 'Home', url: '/' }, { name: cat.name, url: `/${cat.slug}/` }, { name: t.name, url: t.url }]);
  const related = t.related.map((s) => toolBySlug[s]).filter((x) => x && isPublished(x));
  const relArticles = articles.filter((a) => a.tools?.includes(t.slug)).slice(0, 3);
  const sec = (h, inner) => (inner ? `<h2>${esc(h)}</h2>${inner}` : '');
  const content = [
    sec(`What the ${t.name} does`, paras(c.what)),
    sec('How to use it', c.how?.length ? `<ol>${c.how.map((x) => `<li>${esc(x)}</li>`).join('')}</ol>` : ''),
    sec('Practical examples', list(c.examples)),
    sec('Supported formats', c.formats ? `<p>${esc(c.formats)}</p>` : ''),
    sec('Features', list(c.features)),
    sec('Limitations', list(c.limits)),
    sec('Privacy', paras([c.privacy])),
    c.formulas ? sec('Formula and assumptions', paras(c.formulas)) : '',
    sec('Frequently asked questions', faqHtml(c.faq)),
  ].join('');
  const body = `<div class="container">${bc.html}
<div class="tool-head"><span class="ico-badge">${icon(t.icon)}</span><div><h1>${esc(c.h1 || t.name)}</h1><p>${esc(c.intro || t.description)}</p></div></div>
<section class="card tool-surface" id="tool-root" data-tool="${esc(t.slug)}" aria-label="${esc(t.name)}"><div class="tool-loading"><div class="spinner" role="status"></div><span>Loading tool…</span></div><noscript><p class="status warn">${icon('triangle-alert')}<span>This tool needs JavaScript to run in your browser.</span></p></noscript></section>
${adSlot('toolBelowResults')}
<div class="tool-content"><article class="prose">${content}${adSlot('toolContent')}</article>
<aside class="card side-box" aria-label="Related">${related.length ? `<h2>Related tools</h2><ul>${related.map((r) => `<li><a href="${esc(r.url)}">${icon(r.icon)} ${esc(r.name)}</a></li>`).join('')}</ul>` : ''}${relArticles.length ? `<h2 style="margin-top:1rem">Related articles</h2><ul>${relArticles.map((a) => `<li><a href="/blog/${esc(a.slug)}/">${esc(a.title)}</a></li>`).join('')}</ul>` : ''}<h2 style="margin-top:1rem">More ${esc(cat.name.toLowerCase())}</h2><p style="margin:0"><a href="/${cat.slug}/">See all ${esc(cat.name)}</a></p></aside></div></div>`;
  const ld = [bc.ld, { '@context': 'https://schema.org', '@type': 'WebApplication', name: t.name, url: abs(t.url), description: t.description, applicationCategory: 'UtilitiesApplication', operatingSystem: 'Any (modern web browser)', browserRequirements: t.browser, offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' } }];
  if (c.faq?.length) ld.push({ '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: c.faq.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })) });
  return page({ title: c.title || `${t.name} – Free Online Tool`, description: c.meta || t.description, path: t.url, body, assets: { ...assets, extraScripts: [assets.toolPage] }, ld, current: '' });
}

export function blogIndex({ assets, articles, includeDrafts }) {
  const bc = breadcrumbs([{ name: 'Home', url: '/' }, { name: 'Blog', url: '/blog/' }]);
  const body = `<div class="container">${bc.html}<div class="page-head"><h1>Blog</h1><p class="lead">Guides and tutorials for getting more out of the tools.</p></div>
${articles.length ? `<div class="grid grid-articles">${articles.map(articleCard).join('')}</div>` : '<div class="empty"><p><strong>No published articles yet.</strong></p><p>Draft guides are being reviewed for accuracy before publication.</p><p><a href="/tools/">Browse the tools</a> in the meantime.</p></div>'}</div>`;
  return page({ title: 'Blog – Guides and Tutorials', description: 'Guides and tutorials for compressing images, working with PDFs, QR codes, passwords, SEO files and more.', path: '/blog/', body, assets, current: '/blog/', ld: [bc.ld] });
}

export function articlePage(a, { assets, articles }) {
  const bc = breadcrumbs([{ name: 'Home', url: '/' }, { name: 'Blog', url: '/blog/' }, { name: a.title, url: `/blog/${a.slug}/` }]);
  const rel = (a.tools || []).map((s) => toolBySlug[s]).filter((x) => x && isPublished(x));
  const moreArticles = articles.filter((x) => x.slug !== a.slug && x.categoryId === a.categoryId).slice(0, 2);
  const toc = a.sections.map((s, i) => `<li><a href="#s${i}">${esc(s.h)}</a></li>`).join('');
  const sections = a.sections.map((s, i) => `<h2 id="s${i}">${esc(s.h)}</h2>${paras(s.p)}${s.ol ? `<ol>${s.ol.map((x) => `<li>${esc(x)}</li>`).join('')}</ol>` : ''}${s.ul ? list(s.ul) : ''}${i === 1 ? adSlot('articleInline') : ''}`).join('');
  const body = `<div class="container">${bc.html}<article class="prose" style="margin:0 auto 2rem"><div class="meta" style="margin-bottom:.6rem"><span class="badge">${esc(a.category)}</span>${a.draft ? '<span class="badge badge-warn">DRAFT – not reviewed</span>' : ''}<span>By ${esc(site.name)}</span><time datetime="${esc(a.published)}">${esc(a.published)}</time>${a.updated ? `<span>Updated <time datetime="${esc(a.updated)}">${esc(a.updated)}</time></span>` : ''}</div>
<h1>${esc(a.title)}</h1><p class="lead muted">${esc(a.description)}</p>
<nav class="card toc" aria-label="Table of contents"><strong>Contents</strong><ol>${toc}</ol></nav>
${sections}
${rel.length ? `<h2>Try the tools</h2><div class="grid grid-tools">${rel.map(toolCard).join('')}</div>` : ''}
${moreArticles.length ? `<h2>Related articles</h2><div class="grid grid-articles">${moreArticles.map(articleCard).join('')}</div>` : ''}
<p><a class="chip" target="_blank" rel="noopener" href="https://www.pinterest.com/pin/create/button/?url=${encodeURIComponent(abs('/blog/' + a.slug + '/'))}&description=${encodeURIComponent(a.title)}">Save to Pinterest</a></p></article></div>`;
  const ld = [bc.ld];
  if (!a.draft) ld.push({ '@context': 'https://schema.org', '@type': 'Article', headline: a.title, description: a.description, datePublished: a.published, ...(a.updated ? { dateModified: a.updated } : {}), author: { '@type': 'Organization', name: site.name }, publisher: { '@type': 'Organization', name: site.name }, mainEntityOfPage: abs('/blog/' + a.slug + '/') });
  return page({ title: a.title, description: a.description, path: `/blog/${a.slug}/`, body, assets, ld, current: '/blog/', ogType: 'article', noindex: !!a.draft, og: { pinImage: `/images/pin-default.png` } });
}

export function legalPage(key, { assets }) {
  const p = legalPages[key];
  const bc = breadcrumbs([{ name: 'Home', url: '/' }, { name: p.title, url: `/${key}/` }]);
  const body = `<div class="container">${bc.html}<div class="page-head"><h1>${esc(p.title)}</h1>${p.draft ? `<p class="status warn">${icon('triangle-alert')}<span><strong>Draft for owner review.</strong> This text was prepared as a starting point and is not legal advice. Review it (ideally with a qualified professional) before launch. Last updated ${esc(site.legalLastUpdated)}.</span></p>` : ''}</div><div class="prose">${p.sections.map((s) => `<h2>${esc(s.h)}</h2>${mailLink(paras(s.p))}${s.ul ? mailLink(list(s.ul)) : ''}`).join('')}</div></div>`;
  return page({ title: p.title, description: p.description, path: `/${key}/`, body, assets, ld: [bc.ld] });
}

export function notFoundPage({ assets }) {
  const body = `<div class="container"><div class="page-head" style="text-align:center;padding:4rem 0"><h1>Page not found</h1><p class="lead" style="margin:0 auto 1.5rem">The page you are looking for does not exist or has moved.</p><div class="actions" style="justify-content:center"><a class="btn btn-primary" href="/">Go to homepage</a><a class="btn btn-secondary" href="/tools/">Browse all tools</a></div></div></div>`;
  return page({ title: 'Page not found', description: 'The page you requested could not be found.', path: '/404.html', body, assets, noindex: true });
}
