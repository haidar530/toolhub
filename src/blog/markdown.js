// Minimal, safe Markdown -> HTML for blog articles. Raw HTML in the source is escaped, never passed through.
// Supported: ## / ### headings, paragraphs, - / * lists, 1. lists, > quotes, ``` code, ---, **bold**, *italic*, `code`,
// [links](url), ![images](/images/blog/x.webp "optional caption"). The H1 is the article title, so "# " is not allowed.
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const slugify = (s) => s.toLowerCase().replace(/<[^>]+>/g, '').replace(/&[a-z]+;/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const safeUrl = (u) => (/^(https?:\/\/|mailto:|\/|#)/i.test(u.trim()) ? u.trim() : '#');

export function inline(text, ctx = {}) {
  let s = esc(text);
  const stash = []; const keep = (h) => `\u0000${stash.push(h) - 1}\u0000`;
  s = s.replace(/`([^`]+)`/g, (_, c) => keep(`<code>${c}</code>`));
  s = s.replace(/!\[([^\]]*)\]\(([^)\s]+)(?:\s+&quot;([^&]*)&quot;)?\)/g, (_, alt, src, cap) => { (ctx.images ||= []).push(src); return keep(`<img src="${esc(safeUrl(src))}" alt="${alt}"${(() => { const z = ctx.sizeOf && ctx.sizeOf(src); return z ? ` width="${z.width}" height="${z.height}"` : ''; })()} loading="lazy" decoding="async">${cap ? `<!--cap:${cap}-->` : ''}`); });
  s = s.replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (_, t, u) => { const ext = /^https?:\/\//i.test(u) && !u.startsWith('https://toolhub') ; return keep(`<a href="${esc(safeUrl(u))}"${ext ? ' rel="noopener"' : ''}>${t}</a>`); });
  s = s.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>').replace(/(^|[^*])\*([^*\s][^*]*)\*/g, '$1<em>$2</em>');
  return s.replace(/\u0000(\d+)\u0000/g, (_, i) => stash[i]);
}

export function renderMarkdown(src, { sizeOf } = {}) {
  const lines = src.replace(/\r\n?/g, '\n').split('\n'), out = [], toc = [], ctx = { images: [], sizeOf };
  let i = 0;
  const para = [];
  const flush = () => { if (para.length) { out.push(`<p>${inline(para.join(' '), ctx)}</p>`); para.length = 0; } };
  while (i < lines.length) {
    const l = lines[i];
    if (/^```/.test(l)) { flush(); const buf = []; i++; while (i < lines.length && !/^```/.test(lines[i])) buf.push(lines[i++]); i++; out.push(`<pre><code>${esc(buf.join('\n'))}</code></pre>`); continue; }
    if (!l.trim()) { flush(); i++; continue; }
    let m;
    if ((m = l.match(/^(#{2,3})\s+(.+?)\s*#*$/))) { flush(); const lvl = m[1].length, html = inline(m[2], ctx), id = slugify(m[2]); if (lvl === 2) toc.push({ id, text: m[2].replace(/[*`]/g, '') }); out.push(`<h${lvl} id="${id}">${html}</h${lvl}>`); i++; continue; }
    if (/^#\s/.test(l)) throw new Error('Do not use a single "# " heading: the article title is the page heading. Use "## " for sections.');
    if (/^(-{3,}|\*{3,})\s*$/.test(l)) { flush(); out.push('<hr>'); i++; continue; }
    if (/^>\s?/.test(l)) { flush(); const buf = []; while (i < lines.length && /^>\s?/.test(lines[i])) buf.push(lines[i++].replace(/^>\s?/, '')); out.push(`<blockquote><p>${inline(buf.join(' '), ctx)}</p></blockquote>`); continue; }
    if (/^\s*[-*]\s+/.test(l)) { flush(); const items = []; while (i < lines.length && /^\s*[-*]\s+/.test(lines[i])) items.push(lines[i++].replace(/^\s*[-*]\s+/, '')); out.push(`<ul>${items.map((x) => `<li>${inline(x, ctx)}</li>`).join('')}</ul>`); continue; }
    if (/^\s*\d+[.)]\s+/.test(l)) { flush(); const items = []; while (i < lines.length && /^\s*\d+[.)]\s+/.test(lines[i])) items.push(lines[i++].replace(/^\s*\d+[.)]\s+/, '')); out.push(`<ol>${items.map((x) => `<li>${inline(x, ctx)}</li>`).join('')}</ol>`); continue; }
    para.push(l.trim()); i++;
  }
  flush();
  // a paragraph that only holds an image (optionally with a caption) becomes a <figure>
  const html = out.join('\n').replace(/<p>(<img [^>]*>)(?:<!--cap:([^>]*?)-->)?<\/p>/g, (_, img, cap) => `<figure>${img}${cap ? `<figcaption>${cap}</figcaption>` : ''}</figure>`).replace(/<!--cap:[^>]*?-->/g, '');
  const text = html.replace(/<pre>[\s\S]*?<\/pre>/g, ' ').replace(/<[^>]+>/g, ' ').replace(/&[a-z#0-9]+;/g, ' ');
  return { html, toc, images: ctx.images, words: (text.match(/\S+/g) || []).length };
}
