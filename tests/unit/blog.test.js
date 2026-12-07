import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { renderMarkdown, inline, slugify } from '../../src/blog/markdown.js';
import { parseFrontMatter, loadArticles } from '../../src/blog/loader.js';

describe('markdown', () => {
  it('renders headings with ids, paragraphs, lists, quotes, code', () => {
    const r = renderMarkdown('## First part\n\nHello **bold** and *it* and `x<y`.\n\n- a\n- b\n\n1. one\n2. two\n\n> quoted\n\n```\n<b>raw</b>\n```\n');
    expect(r.html).toContain('<h2 id="first-part">First part</h2>'); expect(r.html).toContain('<strong>bold</strong>'); expect(r.html).toContain('<em>it</em>'); expect(r.html).toContain('<code>x&lt;y</code>');
    expect(r.html).toContain('<ul><li>a</li><li>b</li></ul>'); expect(r.html).toContain('<ol><li>one</li><li>two</li></ol>'); expect(r.html).toContain('<blockquote>'); expect(r.html).toContain('&lt;b&gt;raw&lt;/b&gt;');
    expect(r.toc).toEqual([{ id: 'first-part', text: 'First part' }]); expect(r.words).toBeGreaterThan(5);
  });
  it('escapes raw HTML and blocks unsafe links', () => {
    const h = renderMarkdown('<script>alert(1)</script> [x](javascript:alert(1)) [ok](https://example.org/a)').html;
    expect(h).not.toContain('<script>'); expect(h).toContain('&lt;script&gt;'); expect(h).toContain('href="#"'); expect(h).toContain('href="https://example.org/a" rel="noopener"');
  });
  it('turns an image paragraph into a figure with caption and reports image paths', () => {
    const r = renderMarkdown('![A sample](/images/blog/a.webp "Caption text")');
    expect(r.html).toContain('<figure><img src="/images/blog/a.webp" alt="A sample"'); expect(r.html).toContain('<figcaption>Caption text</figcaption>'); expect(r.images).toEqual(['/images/blog/a.webp']);
  });
  it('rejects a single # heading', () => { expect(() => renderMarkdown('# Title')).toThrow(/## /); });
  it('slugify', () => { expect(slugify('How to: Merge PDFs!')).toBe('how-to-merge-pdfs'); });
  it('inline keeps lone asterisks', () => { expect(inline('User-agent: *, then Allow')).toBe('User-agent: *, then Allow'); });
});

describe('front matter and loader', () => {
  const mk = (files) => { const d = fs.mkdtempSync(path.join(os.tmpdir(), 'blog-')), pub = fs.mkdtempSync(path.join(os.tmpdir(), 'pub-')); fs.mkdirSync(path.join(pub, 'images/blog'), { recursive: true }); for (const [n, c] of Object.entries(files)) fs.writeFileSync(path.join(d, n), c); return { dir: d, publicDir: pub }; };
  const fakeWebp = (w, h) => { const b = Buffer.alloc(30); b.write('RIFF', 0); b.write('WEBP', 8); b.write('VP8X', 12); b.writeUIntLE(w - 1, 24, 3); b.writeUIntLE(h - 1, 27, 3); return b; };
  const body = '\nIntro text.\n\n## One\n\nText.\n\n## Two\n\nText.\n\n## Three\n\nText.\n';
  it('parses lists, booleans and quotes', () => { const { meta } = parseFrontMatter('---\ntitle: "A: B"\ntools: [qr-code-generator, password-generator]\ndraft: false\n# comment\n---\nx'); expect(meta).toEqual({ title: 'A: B', tools: ['qr-code-generator', 'password-generator'], draft: false }); });
  it('published, draft, scheduled and default-draft behave correctly', () => {
    const o = mk({ 'a.md': `---\ntitle: A\ndescription: d\ndraft: false\ndate: 2026-01-01\ntools: [qr-code-generator]\n---${body}`, 'b.md': `---\ntitle: B\ndescription: d\ndraft: true\n---${body}`, 'c.md': `---\ntitle: C\ndescription: d\ndraft: false\ndate: 2030-01-01\n---${body}`, 'd.md': `---\ntitle: D\ndescription: d\n---${body}` });
    const r = Object.fromEntries(loadArticles({ ...o, today: '2026-06-01' }).map((a) => [a.slug, a]));
    expect(r.a.hidden).toBe(false); expect(r.b.hidden).toBe(true); expect(r.c.scheduled).toBe(true); expect(r.c.hidden).toBe(true); expect(r.d.draft).toBe(true); expect(r.a.toc.length).toBe(3); expect(r.a.readingMinutes).toBe(1);
  });
  it('picks up public/images/blog/<slug>.webp and demands alt text', () => {
    const o = mk({ 'p.md': `---\ntitle: P\ndescription: d\n---${body}` }); fs.writeFileSync(path.join(o.publicDir, 'images/blog/p.webp'), fakeWebp(800, 600));
    expect(() => loadArticles(o)).toThrow(/imageAlt/);
    fs.writeFileSync(path.join(o.dir, 'p.md'), `---\ntitle: P\ndescription: d\nimageAlt: "A picture"\n---${body}`); const [a] = loadArticles(o); expect(a.image).toBe('/images/blog/p.webp'); expect([a.imageW, a.imageH]).toEqual([800, 600]);
  });
  it('rejects a featured image that is not a real WebP and reads real dimensions for body images', () => {
    const o = mk({ 'p.md': `---\ntitle: P\ndescription: d\nimageAlt: "A picture"\n---${body}` }); fs.writeFileSync(path.join(o.publicDir, 'images/blog/p.webp'), 'not a webp, just renamed');
    expect(() => loadArticles(o)).toThrow(/not a valid WebP/);
    fs.writeFileSync(path.join(o.publicDir, 'images/blog/p.webp'), fakeWebp(1200, 630)); fs.writeFileSync(path.join(o.publicDir, 'images/blog/in.webp'), fakeWebp(640, 360));
    fs.writeFileSync(path.join(o.dir, 'p.md'), `---\ntitle: P\ndescription: d\nimageAlt: "A picture"\n---${body}\n![Inline](/images/blog/in.webp)\n`);
    expect(loadArticles(o)[0].html).toContain('width="640" height="360"');
  });
  it('fails with a helpful message for bad input', () => {
    expect(() => loadArticles(mk({ 'x.md': '---\ntitle: X\n---\nbody' }))).toThrow(/description is required/);
    expect(() => loadArticles(mk({ 'x.md': `---\ntitle: X\ndescription: d\ndraft: false\n---${body}` }))).toThrow(/date: YYYY-MM-DD/);
    expect(() => loadArticles(mk({ 'x.md': `---\ntitle: X\ndescription: d\ntools: [nope]\n---${body}` }))).toThrow(/unknown tool slug/);
    expect(() => loadArticles(mk({ 'x.md': `---\ntitle: X\ndescription: d\n---\n![a](https://evil.example/x.png)` }))).toThrow(/external images/);
    expect(() => loadArticles(mk({ 'x.md': `---\ntitle: X\ndescription: d\n---\n![a](/images/blog/missing.webp)` }))).toThrow(/not found/);
    expect(() => loadArticles(mk({ 'x.md': 'no front matter' }))).toThrow(/front matter/);
  });
});
