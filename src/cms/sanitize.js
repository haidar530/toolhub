// Allow-list HTML sanitizer for article content. Pure string processing (no DOM), so it runs in Cloudflare Workers and in tests.
// Anything not explicitly allowed is removed: scripts, styles, iframes, forms, event handlers, style attributes, data:/javascript: URLs.
const VOID = new Set(['br', 'hr', 'img']);
const ALLOWED = new Set(['p', 'br', 'h2', 'h3', 'h4', 'h5', 'h6', 'strong', 'em', 'u', 's', 'del', 'ins', 'mark', 'sub', 'sup', 'small', 'kbd', 'ul', 'ol', 'li', 'blockquote', 'pre', 'code', 'hr', 'a', 'img', 'figure', 'figcaption', 'table', 'thead', 'tbody', 'tfoot', 'tr', 'th', 'td', 'caption']);
const RENAME = { h1: 'h2', b: 'strong', i: 'em', strike: 's' };
// Removed together with their content.
const DROP = new Set(['script', 'style', 'iframe', 'frame', 'frameset', 'object', 'embed', 'applet', 'noscript', 'template', 'svg', 'math', 'form', 'textarea', 'select', 'option', 'button', 'input', 'link', 'meta', 'base', 'head', 'title', 'audio', 'video', 'source', 'canvas', 'dialog', 'xmp', 'plaintext', 'noembed', 'noframes', 'portal', 'object']);
const BLOCKS = new Set(['p', 'h2', 'h3', 'h4', 'h5', 'h6', 'ul', 'ol', 'pre', 'blockquote', 'table', 'figure', 'hr']);
const TAG = /<(\/?)([a-zA-Z][a-zA-Z0-9:-]*)((?:\s+[^\s"'<>/=]+(?:\s*=\s*(?:"[^"]*"|'[^']*'|[^\s"'=<>`]+))?)*)\s*(\/?)>/y;
const ATTR = /([^\s"'<>/=]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+)))?/g;
const NAMED = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', colon: ':', tab: '\t', newline: '\n', lpar: '(', rpar: ')', sol: '/' };

export function decodeEntities(s) {
  return String(s).replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);?/gi, (m, e) => {
    if (e[0] === '#') { const n = e[1].toLowerCase() === 'x' ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10); return Number.isFinite(n) && n > 0 && n < 0x110000 ? String.fromCodePoint(n) : ''; }
    const v = NAMED[e.toLowerCase()]; return v === undefined ? m : v;
  });
}
const escAttr = (s) => String(s).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const escText = (s) => s.replace(/&(?!(?:#x[0-9a-f]+|#\d+|[a-z][a-z0-9]{1,31});)/gi, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
// eslint-disable-next-line no-control-regex
const INVISIBLE = new RegExp('[\\u0000-\\u0020\\u007f-\\u009f\\u00ad\\u200b-\\u200f\\u2028\\u2029\\u202a-\\u202e\\u2060\\ufeff]', 'g');

/** Returns a cleaned URL or '' when the URL is not allowed. opts.origins: absolute origins treated as "this site". */
export function safeUrl(raw, { image = false, origins = [] } = {}) {
  const v = decodeEntities(raw).replace(INVISIBLE, '');
  if (!v || v.length > 2000) return '';
  const low = v.toLowerCase();
  if (v.startsWith('//')) return '';
  if (v[0] === '/' || v[0] === '#') return image && v[0] === '#' ? '' : v;
  const m = low.match(/^([a-z][a-z0-9+.-]*):/);
  if (!m) return '';
  if (image) return (m[1] === 'https' || m[1] === 'http') && origins.some((o) => low.startsWith(o.toLowerCase() + '/')) ? v : '';
  if (m[1] === 'http' || m[1] === 'https' || m[1] === 'mailto' || m[1] === 'tel') return v;
  return '';
}

function cleanAttrs(tag, attrStr, opts) {
  const out = []; const seen = new Set(); let external = false;
  for (const m of attrStr.matchAll(ATTR)) {
    const name = m[1].toLowerCase(); if (seen.has(name)) continue; seen.add(name);
    const val = m[2] ?? m[3] ?? m[4] ?? '';
    const dec = decodeEntities(val);
    if (tag === 'a' && name === 'href') { const u = safeUrl(val, opts); if (u) { out.push(['href', u]); external = /^https?:/i.test(u) && !(opts.origins || []).some((o) => u.toLowerCase().startsWith(o.toLowerCase() + '/') || u.toLowerCase() === o.toLowerCase()); } }
    else if (tag === 'a' && name === 'title') out.push(['title', dec.slice(0, 200)]);
    else if (tag === 'img' && name === 'src') { const u = safeUrl(val, { ...opts, image: true }); if (u) out.push(['src', u]); }
    else if (tag === 'img' && (name === 'alt' || name === 'title')) out.push([name, dec.slice(0, 300)]);
    else if (tag === 'img' && (name === 'width' || name === 'height') && /^\d{1,4}$/.test(dec.trim())) out.push([name, dec.trim()]);
    else if ((tag === 'td' || tag === 'th') && (name === 'colspan' || name === 'rowspan') && /^\d{1,2}$/.test(dec.trim())) out.push([name, dec.trim()]);
    else if (tag === 'ol' && name === 'start' && /^\d{1,5}$/.test(dec.trim())) out.push([name, dec.trim()]);
    else if ((tag === 'code' || tag === 'pre') && name === 'class' && /^language-[\w+#-]{1,30}$/.test(dec.trim())) out.push(['class', dec.trim()]);
    else if (/^h[2-6]$/.test(tag) && name === 'id' && /^[a-z][a-z0-9_-]{0,63}$/i.test(dec.trim())) out.push(['id', dec.trim()]);
  }
  if (tag === 'a' && out.some(([k]) => k === 'href') && external) out.push(['rel', 'noopener noreferrer']);
  if (tag === 'img') { if (!out.some(([k]) => k === 'alt')) out.push(['alt', '']); out.push(['loading', 'lazy'], ['decoding', 'async']); }
  return out.map(([k, v]) => ` ${k}="${escAttr(v)}"`).join('');
}

export function sanitizeHtml(input, opts = {}) {
  let s = String(input ?? '').replace(/\0/g, '').replace(/<!--[\s\S]*?-->/g, '').replace(/<!--[\s\S]*$/, '').replace(/<![^>]*>/g, '').replace(/<\?[^>]*>/g, '');
  const out = []; const stack = []; let i = 0;
  while (i < s.length) {
    const lt = s.indexOf('<', i);
    if (lt === -1) { out.push(escText(s.slice(i))); break; }
    if (lt > i) out.push(escText(s.slice(i, lt)));
    TAG.lastIndex = lt; const m = TAG.exec(s);
    if (!m) { out.push('&lt;'); i = lt + 1; continue; }
    i = lt + m[0].length;
    const closing = m[1] === '/'; let name = m[2].toLowerCase(); name = RENAME[name] || name;
    if (DROP.has(m[2].toLowerCase())) {
      if (!closing && !m[4]) { const end = s.toLowerCase().indexOf('</' + m[2].toLowerCase(), i); if (end === -1) { i = s.length; } else { const gt = s.indexOf('>', end); i = gt === -1 ? s.length : gt + 1; } }
      continue;
    }
    if (!ALLOWED.has(name)) continue; // unknown or layout-only tag: keep its text, drop the tag
    if (closing) {
      const at = stack.lastIndexOf(name); if (at === -1) continue;
      while (stack.length > at) out.push(`</${stack.pop()}>`);
      continue;
    }
    if (stack.length >= 40) continue;
    if (BLOCKS.has(name) && stack[stack.length - 1] === 'p') out.push(`</${stack.pop()}>`);
    if (name === 'li' && stack[stack.length - 1] === 'li') out.push(`</${stack.pop()}>`);
    const attrs = cleanAttrs(name, m[3], opts);
    if (name === 'img' && !attrs.includes(' src=')) continue;
    if (VOID.has(name)) out.push(`<${name}${attrs}>`);
    else { out.push(`<${name}${attrs}>`); stack.push(name); }
  }
  while (stack.length) out.push(`</${stack.pop()}>`);
  return out.join('');
}

/** Plain text of (already sanitized or arbitrary) HTML. */
export function htmlToText(html) {
  return decodeEntities(String(html || '').replace(/<(script|style)[\s\S]*?<\/\1>/gi, ' ').replace(/<\/(p|h[1-6]|li|tr|blockquote|figure|pre)>/gi, '\n').replace(/<br\s*\/?>/gi, '\n').replace(/<[^>]*>/g, ' ')).replace(/[ \t\f\v ]+/g, ' ').replace(/ ?\n ?/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
}
