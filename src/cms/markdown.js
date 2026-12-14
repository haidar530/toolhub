// Small Markdown to HTML converter for the import workflow. Output is ALWAYS passed through sanitizeHtml() by the callers.
const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

function inline(t) {
  const codes = [];
  t = t.replace(/`([^`\n]+)`/g, (_, c) => { codes.push(`<code>${esc(c)}</code>`); return `\u0000${codes.length - 1}\u0000`; });
  t = t.replace(/!\[([^\]]*)\]\(\s*([^)\s]+)(?:\s+"([^"]*)")?\s*\)/g, (_, alt, src, title) => `<img src="${src}" alt="${alt.replace(/"/g, '&quot;')}"${title ? ` title="${title.replace(/"/g, '&quot;')}"` : ''}>`);
  t = t.replace(/\[([^\]]+)\]\(\s*([^)\s]+)(?:\s+"([^"]*)")?\s*\)/g, (_, text, href, title) => `<a href="${href}"${title ? ` title="${title.replace(/"/g, '&quot;')}"` : ''}>${text}</a>`);
  t = t.replace(/<(https?:\/\/[^\s>]+)>/g, '<a href="$1">$1</a>');
  t = t.replace(/\*\*([^*\n]+)\*\*|__([^_\n]+)__/g, (_, a, b) => `<strong>${a || b}</strong>`);
  t = t.replace(/(^|[^*\w])\*([^*\s][^*\n]*?)\*(?!\w)|(^|[^_\w])_([^_\s][^_\n]*?)_(?!\w)/g, (m, p1, a, p2, b) => (a !== undefined ? `${p1}<em>${a}</em>` : `${p2}<em>${b}</em>`));
  t = t.replace(/~~([^~\n]+)~~/g, '<del>$1</del>');
  t = t.replace(/ {2,}\n/g, '<br>\n');
  return t.replace(/\u0000(\d+)\u0000/g, (_, n) => codes[Number(n)]);
}

function parseTableRow(l) { return l.trim().replace(/^\|/, '').replace(/\|$/, '').split('|').map((c) => c.trim()); }

function blocks(src) {
  const lines = src.split('\n'); const out = []; let i = 0;
  const isBlank = (l) => /^\s*$/.test(l);
  while (i < lines.length) {
    const l = lines[i];
    if (isBlank(l)) { i++; continue; }
    const fence = l.match(/^\s*(```|~~~)\s*([\w+#-]*)\s*$/);
    if (fence) { const body = []; i++; while (i < lines.length && !lines[i].trim().startsWith(fence[1])) body.push(lines[i++]); i++; out.push(`<pre><code${fence[2] ? ` class="language-${fence[2]}"` : ''}>${esc(body.join('\n'))}</code></pre>`); continue; }
    const hd = l.match(/^(#{1,6})\s+(.+?)\s*#*\s*$/);
    if (hd) { out.push(`<h${hd[1].length}>${inline(hd[2])}</h${hd[1].length}>`); i++; continue; }
    if (/^\s*([-*_])(\s*\1){2,}\s*$/.test(l)) { out.push('<hr>'); i++; continue; }
    if (/^\s*>/.test(l)) { const q = []; while (i < lines.length && /^\s*>/.test(lines[i])) q.push(lines[i++].replace(/^\s*> ?/, '')); out.push(`<blockquote>${blocks(q.join('\n'))}</blockquote>`); continue; }
    if (/^\s*\|.*\|\s*$/.test(l) && i + 1 < lines.length && /^\s*\|?\s*:?-{2,}:?\s*(\|\s*:?-{2,}:?\s*)*\|?\s*$/.test(lines[i + 1])) {
      const head = parseTableRow(l); i += 2; const rows = [];
      while (i < lines.length && /^\s*\|.*\|\s*$/.test(lines[i])) rows.push(parseTableRow(lines[i++]));
      out.push(`<table><thead><tr>${head.map((c) => `<th>${inline(c)}</th>`).join('')}</tr></thead><tbody>${rows.map((r) => `<tr>${r.map((c) => `<td>${inline(c)}</td>`).join('')}</tr>`).join('')}</tbody></table>`); continue;
    }
    const li = l.match(/^(\s*)([-*+]|\d+[.)])\s+(.*)$/);
    if (li) {
      const items = []; // { indent, ordered, text }
      while (i < lines.length) {
        const m = lines[i].match(/^(\s*)([-*+]|\d+[.)])\s+(.*)$/);
        if (m) { items.push({ indent: m[1].replace(/\t/g, '    ').length, ordered: /\d/.test(m[2]), text: m[3] }); i++; }
        else if (/^\s+\S/.test(lines[i]) && items.length && !isBlank(lines[i - 1])) { items[items.length - 1].text += ' ' + lines[i].trim(); i++; }
        else break;
      }
      out.push(renderList(items)); continue;
    }
    // paragraph (raw HTML block lines pass through to the sanitizer)
    const p = []; while (i < lines.length && !isBlank(lines[i]) && !/^\s*(#{1,6}\s|```|~~~|>|([-*_])(\s*\2){2,}\s*$)/.test(lines[i]) && !(p.length && /^\s*([-*+]|\d+[.)])\s+/.test(lines[i]))) p.push(lines[i++]);
    const txt = p.join('\n'); out.push(/^\s*<(p|div|figure|table|ul|ol|h[1-6]|blockquote|pre|img|hr)[\s>]/i.test(txt) ? inline(txt) : `<p>${inline(txt)}</p>`);
  }
  return out.join('\n');
}
function renderList(items) {
  let i = 0;
  const build = (indent) => {
    const ordered = items[i].ordered; let h = `<${ordered ? 'ol' : 'ul'}>`;
    while (i < items.length && items[i].indent >= indent) {
      if (items[i].indent > indent) { h = h.replace(/<\/li>$/, '') + build(items[i].indent) + '</li>'; continue; }
      h += `<li>${inline(items[i].text)}`; i++;
      if (i < items.length && items[i].indent > indent) h += build(items[i].indent);
      h += '</li>';
    }
    return h + `</${ordered ? 'ol' : 'ul'}>`;
  };
  return build(items[0].indent);
}

export function markdownToHtml(md) { return blocks(String(md || '').replace(/\r\n?/g, '\n').replace(/\t/g, '    ')); }

/** Splits optional "---" front matter (simple key: value lines) from the body. */
export function parseFrontMatter(md) {
  const text = String(md || '').replace(/^﻿/, '').replace(/\r\n?/g, '\n');
  const m = text.match(/^---\n([\s\S]*?)\n---\s*(?:\n|$)/);
  if (!m) return { meta: {}, body: text };
  const meta = {};
  for (const line of m[1].split('\n')) {
    const kv = line.match(/^([A-Za-z_][\w-]*)\s*:\s*(.*)$/); if (!kv) continue;
    let v = kv[2].trim().replace(/^["']|["']$/g, '');
    if (/^\[.*\]$/.test(kv[2].trim())) v = kv[2].trim().slice(1, -1).split(',').map((x) => x.trim().replace(/^["']|["']$/g, '')).filter(Boolean);
    meta[kv[1].toLowerCase()] = v;
  }
  return { meta, body: text.slice(m[0].length) };
}
