import { describe, it, expect } from 'vitest';
import { sanitizeHtml, safeUrl, htmlToText } from '../../src/cms/sanitize.js';
import { markdownToHtml, parseFrontMatter } from '../../src/cms/markdown.js';
import { slugify, isValidSlug } from '../../src/cms/slug.js';
import { buildArticleSeo, seoChecks, truncate, wordCount } from '../../src/cms/seo.js';
import { validateArticleInput } from '../../src/cms/validate.js';

const ORIGINS = ['https://toolhub.test'];
const clean = (h) => sanitizeHtml(h, { origins: ORIGINS });

describe('sanitizer blocks XSS', () => {
  const vectors = [
    '<script>alert(1)</script>', '<SCRIPT SRC=//evil.test/x.js></SCRIPT>', '<img src=x onerror=alert(1)>', '<img src="javascript:alert(1)">', '<a href="javascript:alert(1)">x</a>',
    '<a href="JaVaScRiPt:alert(1)">x</a>', '<a href="java\nscript:alert(1)">x</a>', '<a href="&#106;avascript:alert(1)">x</a>', '<a href="&#x6A;avascript&colon;alert(1)">x</a>', '<a href="data:text/html,<script>alert(1)</script>">x</a>',
    '<a href="vbscript:msgbox(1)">x</a>', '<iframe src="https://evil.test"></iframe>', '<svg onload=alert(1)><circle/></svg>', '<math><mi xlink:href="javascript:alert(1)">x</mi></math>', '<style>body{background:url(javascript:alert(1))}</style>',
    '<p style="background:url(javascript:alert(1))">x</p>', '<p onclick="alert(1)">x</p>', '<form action="https://evil.test"><input name=a></form>', '<object data="x"></object>', '<embed src="x">', '<base href="https://evil.test/">',
    '<meta http-equiv="refresh" content="0;url=https://evil.test">', '<link rel=stylesheet href=https://evil.test/x.css>', '<!--<img src=x onerror=alert(1)>-->', '<<script>alert(1)//<</script>', '<scr<script>ipt>alert(1)</scr</script>ipt>',
    '<img src="https://evil.test/track.png">', '<img src="data:image/svg+xml;base64,PHN2Zz48L3N2Zz4=">', '<a href="//evil.test">x</a>', '<video src=x onerror=alert(1)></video>', '<button onclick=alert(1)>x</button>',
  ];
  for (const v of vectors) it(v.slice(0, 60), () => {
    const out = clean(v);
    expect(out).not.toMatch(/<script|<iframe|<svg|<style|<form|<object|<embed|<base|<meta|<link|<video|<button/i);
    expect(out).not.toMatch(/\son\w+\s*=|javascript:|vbscript:|data:|style=/i);
    expect(out).not.toMatch(/src="https:\/\/evil|href="\/\/evil|href="https:\/\/evil/i);
  });
  it('breaks out of attributes safely', () => { const out = clean('<a href="https://ok.test/?a=1&b=2" title="x&quot; onmouseover=&quot;alert(1)">t</a>'); expect(out).not.toMatch(/onmouseover=\s*"/); expect(out).toContain('rel="noopener noreferrer"'); });
  it('stray angle brackets are escaped', () => { expect(clean('1 < 2 and 3 > 2 <b>')).toBe('1 &lt; 2 and 3 &gt; 2 <strong></strong>'); });
});
describe('sanitizer keeps normal content', () => {
  it('keeps formatting, lists, tables, links, same-site images', () => {
    const out = clean('<h1>T</h1><p>Hello <b>bold</b> <i>it</i> <a href="/tools/">tools</a> <a href="https://x.test/">ext</a></p><ul><li>a<li>b</ul><table><tr><td colspan="2">c</td></tr></table><img src="/media/2026/ab-x.png" alt="A" width="10"><pre class="language-js"><code>x &lt; y</code></pre>');
    expect(out).toContain('<h2>T</h2>'); expect(out).toContain('<strong>bold</strong>'); expect(out).toContain('<a href="/tools/">tools</a>'); expect(out).toContain('<a href="https://x.test/" rel="noopener noreferrer">ext</a>');
    expect(out).toContain('<td colspan="2">'); expect(out).toContain('<img src="/media/2026/ab-x.png" alt="A" width="10" loading="lazy" decoding="async">'); expect(out).toContain('<pre class="language-js"><code>x &lt; y</code></pre>'); expect(out).toContain('<li>a</li><li>b</li>');
  });
  it('allows images from the own origin only', () => { expect(clean('<img src="https://toolhub.test/media/a.png" alt="">')).toContain('src="https://toolhub.test/media/a.png"'); expect(clean('<img src="https://other.test/a.png">')).toBe(''); });
  it('closes unclosed tags and ignores stray closers', () => { expect(clean('<p>a<b>b</p></div></i>')).toBe('<p>a<strong>b</strong></p>'); });
  it('limits nesting depth', () => { expect(clean('<blockquote>'.repeat(200) + 'x').match(/<blockquote>/g).length).toBeLessThanOrEqual(40); });
  it('safeUrl', () => { expect(safeUrl('/a')).toBe('/a'); expect(safeUrl('mailto:a@b.c')).toBe('mailto:a@b.c'); expect(safeUrl('javascript:1')).toBe(''); expect(safeUrl('//x.y')).toBe(''); expect(safeUrl('relative')).toBe(''); });
  it('htmlToText', () => { expect(htmlToText('<p>a &amp; b</p><p>c</p>')).toBe('a & b\nc'); });
});
describe('markdown', () => {
  it('converts common syntax', () => {
    const h = markdownToHtml('# T\n\nHello **bold** and *it* and `code` and [link](https://a.test/) ![alt](/media/x.png)\n\n- one\n- two\n  - nested\n\n1. a\n2. b\n\n> quote\n\n```js\nlet a = 1 < 2;\n```\n\n| a | b |\n|---|---|\n| 1 | 2 |\n\n---');
    for (const x of ['<h1>T</h1>', '<strong>bold</strong>', '<em>it</em>', '<code>code</code>', '<a href="https://a.test/">link</a>', '<img src="/media/x.png" alt="alt">', '<ul><li>one</li><li>two<ul><li>nested</li></ul></li></ul>', '<ol><li>a</li><li>b</li></ol>', '<blockquote><p>quote</p></blockquote>', '<code class="language-js">let a = 1 &lt; 2;</code>', '<th>a</th>', '<td>2</td>', '<hr>']) expect(h).toContain(x);
  });
  it('raw HTML in markdown is sanitized afterwards', () => { const out = clean(markdownToHtml('Hi <script>alert(1)</script> <img src=x onerror=alert(1)> [x](javascript:alert(1))')); expect(out).not.toMatch(/script|onerror|javascript:/i); });
  it('front matter', () => { const r = parseFrontMatter('---\ntitle: "A: b"\ntags: [x, "y z"]\nkeyword: k\n---\nBody'); expect(r.meta).toEqual({ title: 'A: b', tags: ['x', 'y z'], keyword: 'k' }); expect(r.body).toBe('Body'); });
});
describe('slugs, seo, validation', () => {
  it('slugify', () => { expect(slugify('Hello, Wörld & Co!')).toBe('hello-world-and-co'); expect(slugify('  --  ')).toBe(''); expect(isValidSlug('ok-slug-1')).toBe(true); for (const bad of ['Bad', 'a--b', '-a', 'page', 'a b', '../x', '']) expect(isValidSlug(bad)).toBe(false); });
  it('builds article SEO data', () => {
    const a = { slug: 's', title: 'My Title', seo_title: 'SEO T', meta_description: 'Desc', content_html: '<p>x</p>', published_at: '2026-01-01T00:00:00.000Z', updated_at: '2026-01-02T00:00:00.000Z', robots_index: 1, canonical_url: '', image_url: '/media/a.png', image_alt: 'alt', author: { name: 'A B' }, category: { name: 'C' }, tags: [{ name: 't' }], word_count: 5, focus_keyword: 'kw' };
    const s = buildArticleSeo(a, { origin: 'https://x.test', siteName: 'ToolHub', logoUrl: '/l.svg', defaultOgImage: '/d.png' });
    expect(s.canonical).toBe('https://x.test/blog/s/'); expect(s.title).toBe('SEO T'); expect(s.robots).toContain('index'); expect(s.image).toBe('https://x.test/media/a.png');
    expect(s.ld[0]['@type']).toBe('BlogPosting'); expect(s.ld[0].author.name).toBe('A B'); expect(s.ld[0].datePublished).toBe(a.published_at); expect(s.ld[1]['@type']).toBe('BreadcrumbList');
    expect(buildArticleSeo({ ...a, robots_index: 0, canonical_url: 'https://o.test/p' }, { origin: 'https://x.test', siteName: 'T', logoUrl: '/l', defaultOgImage: '/d' })).toMatchObject({ robots: 'noindex,nofollow', canonical: 'https://o.test/p' });
  });
  it('checks and helpers', () => { expect(truncate('a '.repeat(100), 20).length).toBeLessThanOrEqual(21); expect(wordCount('<p>one two</p>')).toBe(2); expect(seoChecks({ title: 'x', content_html: '<p>hi</p>' }).some((c) => !c.ok)).toBe(true); });
  it('validates input', () => {
    expect(validateArticleInput({ title: '' }).errors.length).toBeGreaterThan(0);
    expect(validateArticleInput({ title: 'T', slug: 'Bad Slug' }).errors.join()).toMatch(/Slug/);
    expect(validateArticleInput({ title: 'T', canonical_url: 'javascript:alert(1)' }).errors.join()).toMatch(/Canonical/);
    expect(validateArticleInput({ title: 'T', status: 'weird' }).errors.join()).toMatch(/Status/);
    expect(validateArticleInput({ title: 'T', published_at: 'not a date' }).errors.join()).toMatch(/date/);
    expect(validateArticleInput({ title: 'T', related_tools: ['../x'] }).errors.join()).toMatch(/related_tools/);
    expect(validateArticleInput({ title: 'T', tags: 'a' }).errors.join()).toMatch(/Tags/);
    expect(validateArticleInput({ meta_description: 'x' }, { partial: true }).errors).toEqual([]);
    expect(validateArticleInput('x').errors.length).toBe(1);
  });
});
