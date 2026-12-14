// Admin dashboard (single page, hash routing). All data comes from /api/admin/*; the server re-validates and sanitizes everything.
// No innerHTML with dynamic data except the rich-text editor surface, whose content is sanitized on the server before it is stored or shown.
import { h } from '../client/ui.js';
import { seoChecks, truncate } from '../cms/seo.js';
import { slugify } from '../cms/slug.js';

const root = document.getElementById('admin-root');
const state = { tools: null, cats: null, authors: null, status: null, dirty: false };

let csrfToken = '';
const toLogin = () => location.replace('/admin-login/?next=' + encodeURIComponent('/admin/' + location.hash));
async function loadSession() {
  try { const s = await (await fetch('/api/auth/session', { credentials: 'same-origin' })).json(); if (s.authenticated) { csrfToken = s.csrf; state.email = s.email; state.mode = 'password'; } } catch { /* access mode or offline: the first API call reports it */ }
}
async function signOut(everywhere) {
  try { await fetch('/api/auth/' + (everywhere ? 'logout-all' : 'logout'), { method: 'POST', headers: { 'X-Requested-With': 'toolhub-admin', 'X-CSRF-Token': csrfToken }, credentials: 'same-origin' }); } finally { location.replace('/admin-login/'); }
}
// ---- network layer: every request is same-origin (relative URL) and never follows a redirect silently, so failures can be explained safely.
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const HTTP_TEXT = { 400: 'The request was not understood by the server.', 401: 'Your sign-in has expired. Please sign in again.', 403: 'The server refused this request (for example an expired page or a missing permission). Reload the page and try again; if it keeps happening, sign out and in again.', 404: 'This item or service was not found.', 405: 'This action is not allowed by the server.', 409: 'This conflicts with the current state of the website.', 413: 'The file or request is too large.', 415: 'This file type is not supported.', 422: 'Some values are not valid.', 429: 'Too many requests. Please wait a minute and try again.' };
function networkError(err, { method, aborted }) {
  const host = location.host; let text;
  if (aborted) text = 'The server did not answer in time. Check your connection and try again.';
  else if (navigator.onLine === false) text = 'You appear to be offline. Reconnect to the internet and try again.';
  else text = `The request to ${host} could not be completed (no response from the server). Usually this is a connection interruption, a browser extension or firewall blocking the request, or a Cloudflare rule blocking or redirecting /api/ requests. ${method === 'GET' ? '' : 'Nothing was changed. '}Reload the page and try again; if it continues, see “Troubleshooting” in ADMIN-SETUP.md.`;
  const e = new Error(text); e.network = true; e.status = 0; e.cause = err; return e;
}
async function api(path, { method = 'GET', body, form, timeout } = {}) {
  const headers = { 'X-Requested-With': 'toolhub-admin' }; if (csrfToken) headers['X-CSRF-Token'] = csrfToken;
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  const init = () => ({ method, headers, body: form || (body !== undefined ? JSON.stringify(body) : undefined), credentials: 'same-origin', redirect: 'manual', cache: 'no-store' });
  const attempts = method === 'GET' || method === 'PUT' ? 2 : 1; // reading and saving the same values twice is safe; uploads and publishing are never repeated
  let res;
  for (let n = 1; ; n++) {
    const ctl = new AbortController(); const timer = setTimeout(() => ctl.abort(), timeout || (form ? 120000 : 45000));
    try { res = await fetch('/api/admin' + path, { ...init(), signal: ctl.signal }); break; }
    catch (err) { if (n >= attempts || ctl.signal.aborted) throw networkError(err, { method, aborted: ctl.signal.aborted }); await wait(700); }
    finally { clearTimeout(timer); }
  }
  if (res.type === 'opaqueredirect' || (res.status >= 300 && res.status < 400)) {
    if (state.mode === 'password' && res.status === 303) { toLogin(); }
    const e = new Error(`The server redirected this request instead of answering it. The admin area and its API must be opened on the same web address (${location.origin}); a Cloudflare redirect rule for /api/ or for another domain (for example the old pages.dev address) breaks saving. Open the admin on your primary domain and try again.`); e.status = 0; e.redirect = true; throw e;
  }
  const ct = res.headers.get('Content-Type') || '';
  let data; try { data = ct.includes('json') ? await res.json() : await res.text(); } catch { data = null; }
  if (res.status === 401 && state.mode === 'password') toLogin();
  if (!res.ok) { const e = new Error((data && typeof data === 'object' && data.error) || HTTP_TEXT[res.status] || (res.status >= 500 ? `The server had a problem (HTTP ${res.status}). Try again in a moment.` : `Request failed (HTTP ${res.status}).`)); e.details = data && typeof data === 'object' ? data.details : undefined; e.status = res.status; throw e; }
  return data;
}
// ---- image uploads: one implementation for the Media section and for the Website settings image fields
const IMG_TYPES = { 'image/png': 'PNG', 'image/jpeg': 'JPG', 'image/webp': 'WebP', 'image/gif': 'GIF', 'image/avif': 'AVIF' };
async function imageLimit() { try { state.status = state.status || await api('/status'); } catch { /* use the safe default */ } return state.status?.storage === 'r2' ? 5 * 1024 * 1024 : 1_500_000; }
const fmtBytes = (n) => (n >= 1048576 ? `${(n / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1024))} KB`);
/** Checks a chosen file; returns '' when it is acceptable, otherwise a message that says what to change. */
async function checkImageFile(file, allowed = Object.keys(IMG_TYPES)) {
  if (!file) return 'Choose an image file first.';
  if (!allowed.includes(file.type)) return `Unsupported image type${file.type ? ` (${file.type})` : ''}. Use ${allowed.map((t) => IMG_TYPES[t]).join(', ')}. SVG files cannot be uploaded (you can still paste a path to an SVG you added to the website files).`;
  if (!file.size) return 'This file is empty.';
  const max = await imageLimit(); if (file.size > max) return `This image is ${fmtBytes(file.size)}; the maximum is ${fmtBytes(max)}. Make it smaller (for example with the Image Compressor tool) and try again.`;
  return '';
}
async function uploadImage(file, alt, allowed) {
  const problem = await checkImageFile(file, allowed); if (problem) { const e = new Error(problem); e.validation = true; throw e; }
  const fd = new FormData(); fd.append('file', file); fd.append('alt', alt || '');
  return api('/media', { method: 'POST', form: fd });
}
const fmt = (iso) => (iso ? new Date(iso).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' }) : '–');
const toLocalInput = (iso) => { if (!iso) return ''; const d = new Date(iso); const p = (n) => String(n).padStart(2, '0'); return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`; };
const statusOf = (a) => (a.status === 'draft' ? 'draft' : new Date(a.published_at) > new Date() ? 'scheduled' : 'published');
const msg = (kind, text, details) => h('div', { class: `status ${kind} adm-msg`, role: kind === 'err' ? 'alert' : 'status' }, h('span', {}, text, details?.length ? h('ul', {}, details.map((d) => h('li', {}, d))) : null));
const field = (label, control, hint) => h('div', { class: 'field' }, h('label', {}, label, control), hint ? h('span', { class: 'hint' }, hint) : null);
const btn = (text, onclick, cls = 'btn-secondary', extra = {}) => h('button', { type: 'button', class: `btn ${cls} btn-sm`, onclick, ...extra }, text);
const setBusy = (b, on) => { b.disabled = on; b.setAttribute('aria-busy', String(on)); };
function dialog(title, content, { wide } = {}) {
  const d = h('dialog', { class: 'adm-dialog', 'aria-label': title }, h('div', { class: 'adm-bar' }, h('h2', {}, title), btn('Close', () => d.close())), content);
  d.addEventListener('close', () => d.remove()); document.body.append(d); d.showModal(); return d;
}

// ---------------------------------------------------------------- layout
const ROUTES = [['', 'Dashboard'], ['articles', 'Articles'], ['media', 'Media'], ['people', 'Authors & categories'], ['website', 'Website settings'], ['api', 'API keys'], ['settings', 'Settings & backup']];
function shell(active, ...content) {
  root.replaceChildren(h('div', { class: 'adm-bar' }, h('h2', {}, 'Manage your website'), h('div', { class: 'adm-actions' }, h('a', { class: 'btn btn-secondary btn-sm', href: '/blog/' }, 'View blog'), state.mode === 'password' ? [h('span', { class: 'muted' }, state.email), btn('Sign out', () => signOut(false)), btn('Sign out everywhere', () => signOut(true))] : null)),
    h('nav', { class: 'adm-nav', 'aria-label': 'Admin sections' }, ROUTES.map(([r, t]) => h('a', { href: '#/' + r, ...(active === r ? { 'aria-current': 'page' } : {}) }, t))), h('div', { style: { marginTop: '1rem' } }, content));
}
async function loadRefs(force) {
  if (force || !state.cats) [state.cats, state.authors] = await Promise.all([api('/categories'), api('/authors')]).then(([c, a]) => [c.items, a.items]);
  if (!state.tools) state.tools = (await api('/tools')).tools;
}

// ---------------------------------------------------------------- dashboard
async function viewDashboard() {
  const st = await api('/status'); state.status = st;
  const setup = [];
  if (!st.database) setup.push(msg('err', 'The D1 database is not connected. Follow ADMIN-SETUP.md (step “Create the database”).'));
  else if (!st.schema) setup.push(h('div', { class: 'status warn adm-msg' }, h('span', {}, 'The database is connected but empty. '), btn('Set up database', async (e) => { setBusy(e.target, true); try { await api('/setup', { method: 'POST', body: {} }); location.reload(); } catch (x) { alert(x.message); setBusy(e.target, false); } }, 'btn-primary')));
  if (st.storage === 'd1') setup.push(msg('warn', 'Images are stored in the database (maximum 1.5 MB each) because no R2 bucket is connected. See ADMIN-SETUP.md to connect R2 for larger images.'));
  if (!st.database || !st.schema) return shell('', setup);
  const d = await api('/dashboard');
  shell('', setup, h('div', { class: 'adm-cards' }, [['Published', d.stats.published], ['Scheduled', d.stats.scheduled], ['Drafts', d.stats.drafts], ['Images', d.stats.media], ['Authors', d.stats.authors], ['API keys', d.stats.apiKeys]].map(([l, n]) => h('div', { class: 'card adm-stat' }, h('b', {}, String(n)), l))),
    h('div', { class: 'adm-actions' }, h('a', { class: 'btn btn-primary', href: '#/articles/new' }, 'New article'), h('a', { class: 'btn btn-secondary', href: '#/articles' }, 'All articles')),
    h('h2', {}, 'Recently edited'), articleTable(d.recent), h('h2', {}, 'Recent activity'),
    h('ul', {}, d.audit.map((a) => h('li', {}, `${fmt(a.at)} · ${a.actor} · ${a.action} ${a.target}`))));
}

// ---------------------------------------------------------------- article list
function articleTable(items) {
  if (!items.length) return h('div', { class: 'empty' }, h('p', {}, 'No articles yet.'));
  return h('div', { style: { overflowX: 'auto' } }, h('table', { class: 'adm-table' }, h('thead', {}, h('tr', {}, ['Title', 'Status', 'Category', 'Updated', ''].map((t) => h('th', {}, t)))),
    h('tbody', {}, items.map((a) => h('tr', {}, h('td', {}, h('a', { href: `#/articles/${a.id}` }, a.title || '(untitled)'), h('div', { class: 'muted' }, `/blog/${a.slug}/`)), h('td', {}, h('span', { class: `adm-badge ${statusOf(a)}` }, statusOf(a)), a.status === 'published' ? h('div', { class: 'muted' }, fmt(a.published_at)) : null), h('td', {}, a.category?.name || '–'), h('td', {}, fmt(a.updated_at)),
      h('td', {}, statusOf(a) === 'published' ? h('a', { href: `/blog/${a.slug}/`, target: '_blank', rel: 'noopener' }, 'View') : h('a', { href: `/api/admin/articles/${a.id}/preview`, target: '_blank', rel: 'noopener' }, 'Preview')))))));
}
async function viewArticles(query) {
  await loadRefs();
  const params = new URLSearchParams(query || ''); const f = { status: params.get('status') || 'all', q: params.get('q') || '', category: params.get('category') || '', page: params.get('page') || '1' };
  const data = await api('/articles?' + new URLSearchParams({ ...f, perPage: '20' }));
  const go = () => { const p = new URLSearchParams(); for (const [k, v] of Object.entries(f)) if (v && !(k === 'status' && v === 'all') && !(k === 'page' && v === '1')) p.set(k, v); location.hash = '#/articles' + (p.toString() ? '?' + p : ''); };
  const q = h('input', { type: 'search', value: f.q, placeholder: 'Search title, text or slug', 'aria-label': 'Search articles' });
  const st = h('select', { 'aria-label': 'Status' }, ['all', 'draft', 'published', 'scheduled'].map((s) => h('option', { value: s, selected: s === f.status }, s === 'all' ? 'All statuses' : s)));
  const cat = h('select', { 'aria-label': 'Category' }, h('option', { value: '' }, 'All categories'), state.cats.map((c) => h('option', { value: String(c.id), selected: String(c.id) === f.category }, c.name)));
  shell('articles', h('div', { class: 'adm-bar' }, h('h2', {}, `Articles (${data.total})`), h('div', { class: 'adm-actions' }, h('a', { class: 'btn btn-primary', href: '#/articles/new' }, 'New article'), btn('Import Markdown / HTML', () => importDialog()))),
    h('form', { class: 'adm-filters', role: 'search', onsubmit: (e) => { e.preventDefault(); f.q = q.value; f.status = st.value; f.category = cat.value; f.page = '1'; go(); } }, q, st, cat, h('button', { class: 'btn btn-secondary btn-sm', type: 'submit' }, 'Filter')),
    articleTable(data.items),
    data.pages > 1 ? h('div', { class: 'adm-actions' }, btn('Previous', () => { f.page = String(data.page - 1); go(); }, 'btn-secondary', { disabled: data.page <= 1 }), h('span', {}, `Page ${data.page} of ${data.pages}`), btn('Next', () => { f.page = String(data.page + 1); go(); }, 'btn-secondary', { disabled: data.page >= data.pages })) : null);
}

// ---------------------------------------------------------------- import
function importDialog() {
  const fmtSel = h('select', { 'aria-label': 'Format' }, h('option', { value: 'markdown' }, 'Markdown (front matter optional)'), h('option', { value: 'html' }, 'HTML (sanitized)'));
  const ta = h('textarea', { rows: 14, style: { width: '100%' }, 'aria-label': 'Content to import', placeholder: '---\ntitle: My article\ndescription: Short summary\nkeyword: compress image\ntags: [images, tips]\n---\n\n# My article\n\nText…' });
  const file = h('input', { type: 'file', accept: '.md,.markdown,.html,.htm,.txt', 'aria-label': 'Choose a file' });
  file.addEventListener('change', async () => { const f = file.files[0]; if (!f) return; ta.value = await f.text(); fmtSel.value = /\.html?$/i.test(f.name) ? 'html' : 'markdown'; });
  const out = h('div', {}); let d;
  const run = (e) => async () => { setBusy(e, true); out.replaceChildren(); try { const a = await api('/import', { method: 'POST', body: { format: fmtSel.value, text: ta.value, save: true } }); location.hash = `#/articles/${a.id}`; d.close(); } catch (x) { out.replaceChildren(msg('err', x.message, x.details)); setBusy(e, false); } };
  const go = h('button', { type: 'button', class: 'btn btn-primary', onclick: () => run(go)() }, 'Import as draft');
  d = dialog('Import content', h('div', {}, h('p', { class: 'muted' }, 'Paste Markdown or HTML, or choose a file. Unsafe markup (scripts, styles, iframes, event handlers) is removed. Images must already be in the media library. The result is saved as a draft that you can review before publishing.'), field('Format', fmtSel), field('File', file), field('Content', ta), out, go));
}

// ---------------------------------------------------------------- editor
const EMPTY = { id: 0, title: '', slug: '', excerpt: '', content_html: '', content_md: '', status: 'draft', published_at: null, author_id: null, category_id: null, featured_media_id: null, image_url: '', image_alt: '', seo_title: '', meta_description: '', focus_keyword: '', canonical_url: '', og_title: '', og_description: '', robots_index: 1, related_tools: [], tags: [] };
async function viewEditor(idStr) {
  await loadRefs(true);
  let a = idStr === 'new' ? { ...EMPTY } : await api(`/articles/${idStr}`);
  const origin = (state.status ||= await api('/status')).siteUrl;
  let slugTouched = !!a.id; let sourceMode = false;
  const inp = (key, attrs = {}) => { const i = h('input', { type: 'text', value: a[key] ?? '', ...attrs }); i.addEventListener('input', () => { a[key] = i.value; state.dirty = true; refresh(); }); return i; };
  const title = inp('title', { maxLength: 200, 'aria-label': 'Article title', required: true });
  const slug = inp('slug', { maxLength: 80, 'aria-label': 'URL slug' }); slug.addEventListener('input', () => { slugTouched = true; });
  title.addEventListener('input', () => { if (!slugTouched) { slug.value = a.slug = slugify(title.value); refresh(); } });
  const excerpt = h('textarea', { rows: 3, maxLength: 300, 'aria-label': 'Excerpt', value: a.excerpt }); excerpt.addEventListener('input', () => { a.excerpt = excerpt.value; state.dirty = true; });
  // rich text editor
  const ed = h('div', { class: 'adm-editor prose', contentEditable: 'true', role: 'textbox', 'aria-multiline': 'true', 'aria-label': 'Article content', tabIndex: 0 });
  ed.innerHTML = a.content_html; // already sanitized by the server
  const src = h('textarea', { class: 'adm-source', hidden: true, 'aria-label': 'HTML source', spellcheck: false });
  ed.addEventListener('input', () => { state.dirty = true; a.content_html = ed.innerHTML; refresh(); });
  ed.addEventListener('paste', (e) => { e.preventDefault(); document.execCommand('insertText', false, (e.clipboardData || window.clipboardData).getData('text/plain')); });
  const cmd = (c, v) => () => { ed.focus(); document.execCommand(c, false, v); a.content_html = ed.innerHTML; state.dirty = true; refresh(); };
  const tb = (t, label, fn) => h('button', { type: 'button', 'aria-label': label, title: label, onclick: fn }, t);
  const toolbar = h('div', { class: 'adm-toolbar', role: 'toolbar', 'aria-label': 'Formatting' },
    tb('B', 'Bold', cmd('bold')), tb('I', 'Italic', cmd('italic')), tb('H2', 'H2 heading', cmd('formatBlock', 'h2')), tb('H3', 'H3 heading', cmd('formatBlock', 'h3')), tb('¶', 'Paragraph', cmd('formatBlock', 'p')),
    tb('Bulleted', 'Bulleted list', cmd('insertUnorderedList')), tb('Numbered', 'Numbered list', cmd('insertOrderedList')), tb('❝', 'Quote', cmd('formatBlock', 'blockquote')), tb('</>', 'Code block', cmd('formatBlock', 'pre')), tb('―', 'Horizontal rule', cmd('insertHorizontalRule')),
    tb('Link', 'Insert link', () => { const sel = getSelection(); const keep = sel.rangeCount ? sel.getRangeAt(0).cloneRange() : null; const u = prompt('Link address (https://… or /tools/…):'); if (!u) return; ed.focus(); if (keep) { sel.removeAllRanges(); sel.addRange(keep); } document.execCommand('createLink', false, u); a.content_html = ed.innerHTML; state.dirty = true; refresh(); }),
    tb('Unlink', 'Unlink', cmd('unlink')), tb('Image', 'Image from the media library', async () => { const keep = getSelection().rangeCount ? getSelection().getRangeAt(0).cloneRange() : null; const m = await pickMedia(); if (!m) return; ed.focus(); if (keep) { getSelection().removeAllRanges(); getSelection().addRange(keep); } document.execCommand('insertHTML', false, `<img src="${m.url}" alt="${(m.alt || '').replace(/"/g, '&quot;')}">`); a.content_html = ed.innerHTML; state.dirty = true; refresh(); }),
    tb('Undo', 'Undo', cmd('undo')), tb('Redo', 'Redo', cmd('redo')), tb('Clear', 'Clear formatting', cmd('removeFormat')),
    tb('HTML', 'Toggle HTML source', () => { sourceMode = !sourceMode; if (sourceMode) { src.value = ed.innerHTML; } else { ed.innerHTML = src.value; a.content_html = ed.innerHTML; } src.hidden = !sourceMode; ed.hidden = sourceMode; refresh(); }));
  src.addEventListener('input', () => { a.content_html = src.value; state.dirty = true; refresh(); });
  const content = () => (sourceMode ? src.value : ed.innerHTML);
  // side panels
  const select = (key, items, empty) => { const s = h('select', { 'aria-label': empty }, h('option', { value: '' }, empty), items.map((i) => h('option', { value: String(i.id), selected: a[key] === i.id }, i.name))); s.addEventListener('change', () => { a[key] = s.value ? Number(s.value) : null; state.dirty = true; }); return s; };
  const tags = h('input', { type: 'text', value: (a.tags || []).map((t) => t.name || t).join(', '), 'aria-label': 'Tags (comma separated)', placeholder: 'images, pdf, tips' }); tags.addEventListener('input', () => { state.dirty = true; });
  const toolBox = h('div', {}, state.tools.map((t) => { const c = h('input', { type: 'checkbox', checked: a.related_tools.includes(t.slug), 'aria-label': t.name }); c.addEventListener('change', () => { a.related_tools = c.checked ? [...a.related_tools, t.slug] : a.related_tools.filter((x) => x !== t.slug); state.dirty = true; refresh(); }); return h('label', { style: { display: 'flex', gap: '.4rem', fontSize: '.88rem' }, 'data-tool': t.name.toLowerCase() }, c, t.name); }));
  const toolFilter = h('input', { type: 'search', placeholder: 'Filter tools…', 'aria-label': 'Filter tools' }); toolFilter.addEventListener('input', () => toolBox.querySelectorAll('label').forEach((l) => { l.hidden = !l.dataset.tool.includes(toolFilter.value.toLowerCase()); }));
  const toolScroll = h('div', { style: { maxHeight: '220px', overflow: 'auto' } }, toolBox);
  const img = h('div', {}); const alt = inp('image_alt', { maxLength: 200, 'aria-label': 'Image alt text' });
  const drawImg = () => img.replaceChildren(a.image_url ? h('img', { src: a.image_url, alt: a.image_alt || '', style: { maxWidth: '100%', borderRadius: '8px' } }) : h('p', { class: 'muted' }, 'No featured image'), h('div', { class: 'adm-actions' }, btn('Choose image', async () => { const m = await pickMedia(); if (m) { a.featured_media_id = m.id; a.image_url = m.url; if (!a.image_alt) { a.image_alt = m.alt || ''; alt.value = a.image_alt; } state.dirty = true; drawImg(); refresh(); } }), a.image_url ? btn('Remove', () => { a.featured_media_id = null; a.image_url = ''; state.dirty = true; drawImg(); refresh(); }) : null));
  drawImg();
  const seoTitle = inp('seo_title', { maxLength: 70, 'aria-label': 'SEO title' }), metaDesc = h('textarea', { rows: 3, maxLength: 320, 'aria-label': 'Meta description', value: a.meta_description }); metaDesc.addEventListener('input', () => { a.meta_description = metaDesc.value; state.dirty = true; refresh(); });
  const kw = inp('focus_keyword', { maxLength: 100, 'aria-label': 'Focus keyword' }), canon = inp('canonical_url', { maxLength: 500, 'aria-label': 'Canonical URL', placeholder: 'Leave empty to use the article address' });
  const ogT = inp('og_title', { maxLength: 100, 'aria-label': 'Social title' }), ogD = h('textarea', { rows: 2, maxLength: 300, 'aria-label': 'Social description', value: a.og_description }); ogD.addEventListener('input', () => { a.og_description = ogD.value; state.dirty = true; refresh(); });
  const robots = h('input', { type: 'checkbox', checked: a.robots_index !== 0 }); robots.addEventListener('change', () => { a.robots_index = robots.checked ? 1 : 0; state.dirty = true; });
  const when = h('input', { type: 'datetime-local', value: toLocalInput(a.published_at), 'aria-label': 'Publication date and time' }); when.addEventListener('input', () => { state.dirty = true; });
  const checks = h('ul', { class: 'adm-check' }); const serp = h('div', { class: 'adm-serp' }); const og = h('div', { class: 'adm-og' });
  function refresh() {
    const c = { ...a, content_html: content(), seo_title: a.seo_title, tags: [] };
    checks.replaceChildren(...seoChecks(c).map((x) => h('li', { class: x.ok ? 'ok' : 'no' }, x.msg)));
    const t = a.seo_title || a.title || 'Article title'; const d = a.meta_description || a.excerpt || 'The meta description appears here.';
    serp.replaceChildren(h('div', { class: 'u' }, `${origin}/blog/${a.slug || 'your-article'}/`), h('div', { class: 't' }, truncate(t, 62)), h('div', { class: 'd' }, truncate(d, 158)));
    og.replaceChildren(a.image_url ? h('img', { src: a.image_url, alt: '' }) : h('div', { class: 'muted' }, 'Default site image will be used'), h('div', {}, h('small', {}, new URL(origin).host), h('strong', {}, ' ' + truncate(a.og_title || t, 70)), h('div', { class: 'muted' }, truncate(a.og_description || d, 110))));
  }
  const out = h('div', {}); const statusLine = h('p', {}, h('span', { class: `adm-badge ${a.id ? statusOf(a) : 'draft'}` }, a.id ? statusOf(a) : 'new'));
  const payload = (extra = {}) => ({ title: a.title, slug: a.slug || undefined, excerpt: a.excerpt, content_html: content(), content_md: a.content_md || '', seo_title: a.seo_title, meta_description: a.meta_description, focus_keyword: a.focus_keyword, canonical_url: a.canonical_url, og_title: a.og_title, og_description: a.og_description, robots_index: a.robots_index, image_alt: a.image_alt, author_id: a.author_id, category_id: a.category_id, featured_media_id: a.featured_media_id, related_tools: a.related_tools, tags: tags.value.split(',').map((x) => x.trim()).filter(Boolean), ...extra });
  async function save(extra, e, done = 'Saved.') {
    if (e) setBusy(e, true); out.replaceChildren();
    try { const saved = a.id ? await api(`/articles/${a.id}`, { method: 'PUT', body: payload(extra) }) : await api('/articles', { method: 'POST', body: payload(extra) }); state.dirty = false; if (!a.id) { location.hash = `#/articles/${saved.id}`; return; } a = saved; out.replaceChildren(msg('ok', done)); slug.value = a.slug; when.value = toLocalInput(a.published_at); statusLine.replaceChildren(h('span', { class: `adm-badge ${statusOf(a)}` }, statusOf(a))); sync(); refresh(); }
    catch (x) { out.replaceChildren(msg('err', x.message, x.details)); } finally { if (e) setBusy(e, false); }
  }
  const publishBtn = h('button', { type: 'button', class: 'btn btn-primary btn-sm' }); const unpubBtn = btn('Unpublish', (e) => save({ status: 'draft' }, e.target, 'Unpublished. It is no longer public and has left the sitemap.'));
  const sync = () => { const live = a.status === 'published'; publishBtn.textContent = live ? 'Update live article' : when.value && new Date(when.value) > new Date() ? 'Schedule' : 'Publish'; unpubBtn.hidden = !live; };
  publishBtn.addEventListener('click', () => { const at = when.value ? new Date(when.value).toISOString() : undefined; const future = at && new Date(at) > new Date(); if (a.status !== 'published' && !confirm(future ? `Schedule this article for ${fmt(at)}?` : 'Publish this article now? It becomes public and is added to the sitemap.')) return; save({ status: 'published', ...(at ? { published_at: at } : {}) }, publishBtn, future ? 'Scheduled.' : 'Published.'); });
  when.addEventListener('input', sync);
  const del = btn('Delete', async () => { if (!confirm('Delete this article permanently? This cannot be undone. (Export a backup first if unsure.)')) return; await api(`/articles/${a.id}`, { method: 'DELETE' }); state.dirty = false; location.hash = '#/articles'; }, 'btn-secondary');
  shell('articles', h('div', { class: 'adm-bar' }, h('h2', {}, a.id ? 'Edit article' : 'New article'), h('a', { href: '#/articles' }, '← All articles')), out,
    h('div', { class: 'adm-grid' }, h('div', {},
      h('div', { class: 'card adm-panel' }, field('Title', title), field('URL slug', slug, `${origin}/blog/${a.slug || '…'}/`), field('Excerpt (shown on the blog list)', excerpt)),
      h('div', { class: 'card adm-panel' }, h('h2', {}, 'Content'), toolbar, ed, src, h('div', { class: 'adm-actions', style: { marginTop: '.6rem' } }, btn('Import Markdown / HTML…', () => importIntoEditor((r) => { a.title ||= r.title; title.value = a.title; ed.innerHTML = r.content_html; a.content_html = r.content_html; a.content_md = r.content_md || ''; if (r.meta.meta_description && !a.meta_description) { a.meta_description = r.meta.meta_description; metaDesc.value = a.meta_description; } state.dirty = true; refresh(); })))),
      h('div', { class: 'card adm-panel' }, h('h2', {}, 'SEO'), field('SEO title', seoTitle, 'Shown in search results; the site name is added automatically.'), field('Meta description', metaDesc), field('Focus keyword', kw), field('Canonical URL', canon, 'Only change this if the same article is published elsewhere first.'), h('label', { style: { display: 'flex', gap: '.5rem' } }, robots, 'Allow search engines to index this article'),
        h('h3', {}, 'Search result preview'), serp, h('h3', {}, 'Social preview'), field('Social title', ogT), field('Social description', ogD), og, h('h3', {}, 'Checklist'), checks)),
    h('aside', {}, h('div', { class: 'card adm-panel' }, h('h2', {}, 'Publish'), statusLine, field('Publish date and time (leave empty for now; a future time schedules it)', when), h('div', { class: 'adm-actions' }, btn('Save draft', (e) => save(a.status === 'published' ? {} : { status: 'draft' }, e.target), 'btn-secondary'), publishBtn, unpubBtn),
        a.id ? h('p', {}, h('a', { href: `/api/admin/articles/${a.id}/preview`, target: '_blank', rel: 'noopener' }, 'Preview in a new tab'), ' · ', h('a', { href: `/api/admin/articles/${a.id}/export?format=md`, download: '' }, 'Export Markdown')) : h('p', { class: 'muted' }, 'Save the article to enable preview.'), a.id ? del : null),
      h('div', { class: 'card adm-panel' }, h('h2', {}, 'Featured image'), img, field('Image alt text (describe the image)', alt)),
      h('div', { class: 'card adm-panel' }, h('h2', {}, 'Organise'), field('Category', select('category_id', state.cats, 'No category')), field('Author', select('author_id', state.authors, 'No author (shows the site name)')), field('Tags', tags)),
      h('div', { class: 'card adm-panel' }, h('h2', {}, 'Related tools'), h('p', { class: 'muted' }, 'Shown as “Related tools” cards (icon, name, description and a Use Tool button) under the article.'), toolFilter, toolScroll))));
  sync(); refresh();
}
function importIntoEditor(apply) {
  const fmtSel = h('select', { 'aria-label': 'Format' }, h('option', { value: 'markdown' }, 'Markdown'), h('option', { value: 'html' }, 'HTML'));
  const ta = h('textarea', { rows: 12, style: { width: '100%' }, 'aria-label': 'Content' }); const out = h('div', {}); let d;
  const go = h('button', { type: 'button', class: 'btn btn-primary', onclick: async () => { setBusy(go, true); try { apply(await api('/import', { method: 'POST', body: { format: fmtSel.value, text: ta.value } })); d.close(); } catch (x) { out.replaceChildren(msg('err', x.message, x.details)); setBusy(go, false); } } }, 'Replace the article content');
  d = dialog('Import into this article', h('div', {}, h('p', { class: 'muted' }, 'This replaces the current content. Unsafe markup is removed.'), field('Format', fmtSel), field('Content', ta), out, go));
}

// ---------------------------------------------------------------- media
function pickMedia() {
  return new Promise((resolve) => {
    const holder = h('div', {}); let chosen = null; const d = dialog('Media library', holder);
    d.addEventListener('close', () => resolve(chosen));
    mediaGrid(holder, (m) => { chosen = m; d.close(); });
  });
}
async function mediaGrid(holder, onPick) {
  const q = h('input', { type: 'search', placeholder: 'Search images', 'aria-label': 'Search images' }); const grid = h('div', { class: 'adm-media' }); const out = h('div', {});
  const file = h('input', { type: 'file', accept: 'image/jpeg,image/png,image/webp,image/gif,image/avif', 'aria-label': 'Upload image' }); const altIn = h('input', { type: 'text', placeholder: 'Alt text for the new image', 'aria-label': 'Alt text for the new image', maxLength: 200 });
  async function load() {
    try {
      const r = await api('/media?q=' + encodeURIComponent(q.value));
      grid.replaceChildren(...(r.items.length ? r.items.map((m) => { const fig = h('figure', { ...(onPick ? { class: 'pick', tabIndex: 0, role: 'button', 'aria-label': `Use ${m.filename}` } : {}) }, h('img', { src: m.url, alt: m.alt || '', loading: 'lazy' }), h('figcaption', {}, m.filename, h('div', { class: 'muted' }, m.alt || 'No alt text')));
        if (onPick) { fig.addEventListener('click', () => onPick(m)); fig.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onPick(m); } }); }
        else fig.append(h('div', { class: 'adm-actions', style: { padding: '0 .5rem .5rem' } }, btn('Alt text', async () => { const v = prompt('Alt text:', m.alt || ''); if (v === null) return; await api(`/media/${m.id}`, { method: 'PUT', body: { alt: v } }); load(); }), btn('Copy URL', () => navigator.clipboard?.writeText(m.url)), btn('Delete', async () => { if (!confirm('Delete this image?')) return; try { await api(`/media/${m.id}`, { method: 'DELETE' }); load(); } catch (x) { alert(x.message); } })));
        return fig; }) : [h('p', { class: 'muted' }, 'No images yet. Upload one above.')]));
    } catch (x) { out.replaceChildren(msg('err', x.message)); }
  }
  const up = h('button', { type: 'button', class: 'btn btn-primary btn-sm', onclick: async () => { setBusy(up, true); out.replaceChildren(msg('warn', 'Uploading…')); try { await uploadImage(file.files[0], altIn.value); file.value = ''; altIn.value = ''; out.replaceChildren(msg('ok', 'Uploaded.')); await load(); } catch (x) { out.replaceChildren(msg('err', x.message)); } setBusy(up, false); } }, 'Upload');
  q.addEventListener('input', () => { clearTimeout(q._t); q._t = setTimeout(load, 250); });
  holder.replaceChildren(h('div', { class: 'adm-filters' }, file, altIn, up), h('p', { class: 'muted' }, 'JPEG, PNG, WebP, GIF or AVIF, up to 5 MB with R2 (1.5 MB without). SVG is not accepted.'), out, q, grid); load();
}
async function viewMedia() { const holder = h('div', {}); shell('media', h('h2', {}, 'Media library'), holder); mediaGrid(holder, null); }

// ---------------------------------------------------------------- authors / categories
async function viewPeople() {
  await loadRefs(true);
  const sect = (kind, label, items, fields) => {
    const rows = items.map((i) => h('tr', {}, h('td', {}, i.name, h('div', { class: 'muted' }, i.slug)), h('td', { class: 'num' }, String(i.article_count ?? 0)), h('td', {}, btn('Edit', () => form(kind, label, fields, i)), ' ', btn('Delete', async () => { if (!confirm(`Delete ${label} “${i.name}”? Articles keep existing but lose this ${label}.`)) return; await api(`/${kind}/${i.id}`, { method: 'DELETE' }); viewPeople(); }))));
    return h('div', { class: 'card adm-panel' }, h('div', { class: 'adm-bar' }, h('h2', {}, kind === 'authors' ? 'Authors' : 'Categories'), btn(`Add ${label}`, () => form(kind, label, fields, null), 'btn-primary')), items.length ? h('table', { class: 'adm-table' }, h('thead', {}, h('tr', {}, h('th', {}, 'Name'), h('th', { class: 'num' }, 'Articles'), h('th', {}, ''))), h('tbody', {}, rows)) : h('p', { class: 'muted' }, `No ${kind} yet.`));
  };
  const form = (kind, label, fields, item) => {
    const inputs = Object.fromEntries(fields.map(([k, l, area]) => [k, area ? h('textarea', { rows: 3, value: item?.[k] || '', 'aria-label': l }) : h('input', { type: 'text', value: item?.[k] || '', 'aria-label': l })])); const out = h('div', {}); let d;
    const save = h('button', { type: 'button', class: 'btn btn-primary', onclick: async () => { try { await api(item ? `/${kind}/${item.id}` : `/${kind}`, { method: item ? 'PUT' : 'POST', body: Object.fromEntries(Object.entries(inputs).map(([k, i]) => [k, i.value])) }); d.close(); viewPeople(); } catch (x) { out.replaceChildren(msg('err', x.message, x.details)); } } }, 'Save');
    d = dialog(`${item ? 'Edit' : 'Add'} ${label}`, h('div', {}, fields.map(([k, l]) => field(l, inputs[k])), out, save));
  };
  shell('people', sect('authors', 'author', state.authors, [['name', 'Name'], ['slug', 'URL name (optional)'], ['bio', 'Short bio (shown under articles)', true], ['website', 'Website (https://…)']]), sect('categories', 'category', state.cats, [['name', 'Name'], ['slug', 'URL name (optional)'], ['description', 'Description', true]]));
}

// ---------------------------------------------------------------- API keys
async function viewApi() {
  const d = await api('/api-keys'); const out = h('div', {});
  const name = h('input', { type: 'text', maxLength: 80, 'aria-label': 'Key name', placeholder: 'e.g. Muse AI drafts' });
  const boxes = d.scopes.map((s) => ({ s, c: h('input', { type: 'checkbox', checked: s === 'articles:read' || s === 'articles:write', 'aria-label': s }) }));
  const make = h('button', { type: 'button', class: 'btn btn-primary btn-sm', onclick: async () => { setBusy(make, true); try { const k = await api('/api-keys', { method: 'POST', body: { name: name.value, scopes: boxes.filter((b) => b.c.checked).map((b) => b.s) } }); out.replaceChildren(h('div', { class: 'status warn adm-msg' }, h('span', {}, h('strong', {}, 'Copy this key now. '), 'It is shown only once and cannot be recovered.', h('div', { class: 'adm-token' }, k.token), btn('Copy', () => navigator.clipboard?.writeText(k.token))))); setTimeout(() => {}, 0); load2(); } catch (x) { out.replaceChildren(msg('err', x.message, x.details)); } setBusy(make, false); } }, 'Create key');
  const list = h('div', {}); async function load2() { const r = await api('/api-keys'); list.replaceChildren(r.items.length ? h('table', { class: 'adm-table' }, h('thead', {}, h('tr', {}, ['Name', 'Prefix', 'Scopes', 'Last used', ''].map((t) => h('th', {}, t)))), h('tbody', {}, r.items.map((k) => h('tr', {}, h('td', {}, k.name), h('td', {}, 'thk_' + k.prefix), h('td', {}, k.scopes.join(', ')), h('td', {}, k.revoked_at ? 'Revoked' : fmt(k.last_used_at)), h('td', {}, k.revoked_at ? '' : btn('Revoke', async () => { if (confirm(`Revoke “${k.name}”? Software using it stops working immediately.`)) { await api(`/api-keys/${k.id}`, { method: 'DELETE' }); load2(); } })))))) : h('p', { class: 'muted' }, 'No keys yet.')); }
  shell('api', h('h2', {}, 'API keys'), h('p', { class: 'muted' }, 'Keys let external SEO or writing tools talk to the REST API (see docs/CMS-API.md). Give each tool its own key with only the scopes it needs; revoke a key at any time. Publishing needs the “articles:publish” scope.'),
    h('div', { class: 'card adm-panel' }, field('Name', name), h('fieldset', {}, h('legend', {}, 'Scopes'), boxes.map(({ s, c }) => h('label', { style: { display: 'flex', gap: '.4rem' } }, c, s))), make, out), h('div', { class: 'card adm-panel' }, h('h2', {}, 'Existing keys'), list)); load2();
}

// ---------------------------------------------------------------- settings
async function viewSettings() {
  const st = await api('/status'); const out = h('div', {});
  shell('settings', h('h2', {}, 'Settings & backup'),
    h('div', { class: 'card adm-panel' }, h('h3', {}, 'Connection status'), h('ul', {}, h('li', {}, `Admin sign-in (Cloudflare Access): ${st.access ? 'configured' : 'NOT configured'}`), h('li', {}, `Database (D1): ${st.database ? (st.schema ? 'connected and set up' : 'connected, tables missing') : 'not connected'}`), h('li', {}, `Image storage: ${st.storage === 'r2' ? 'R2 bucket (up to 5 MB per image)' : st.storage === 'd1' ? 'database fallback (up to 1.5 MB per image; R2 not connected)' : 'not available'}`), h('li', {}, `Site address used in links and the sitemap: ${st.siteUrl}`), h('li', {}, `API rate limit: ${st.apiRateLimit} requests per minute per key`)),
      st.database ? btn('Set up / update database', async () => { try { await api('/setup', { method: 'POST', body: {} }); out.replaceChildren(msg('ok', 'Database is ready.')); } catch (x) { out.replaceChildren(msg('err', x.message)); } }, 'btn-primary') : null, out),
    await backupPanel(),
    h('div', { class: 'card adm-panel' }, h('h3', {}, 'Sitemaps'), h('p', {}, 'The blog sitemap is generated live from the published articles and updates automatically when you publish, edit or unpublish:'), h('p', {}, h('a', { href: '/sitemap-blog.xml', target: '_blank', rel: 'noopener' }, `${st.siteUrl}/sitemap-blog.xml`))));
}

// ---------------------------------------------------------------- website settings (brand, logo, SEO defaults)
const SOCIALS = [['pinterest', 'Pinterest'], ['twitter', 'X (Twitter)'], ['facebook', 'Facebook'], ['youtube', 'YouTube'], ['instagram', 'Instagram'], ['linkedin', 'LinkedIn'], ['tiktok', 'TikTok']];
async function viewWebsite() {
  const st = await api('/settings'); const S = st.settings, D = st.defaults, social = S.social || {};
  const inp = (v, ph, extra = {}) => h('input', { type: 'text', value: v || '', placeholder: ph || '', autocomplete: 'off', ...extra });
  const brand = inp(S.brandName, D.name, { maxlength: 60 }), tagline = inp(S.tagline, D.tagline, { maxlength: 120 }), email = inp(S.contactEmail, D.contactEmail, { type: 'email', maxlength: 120 });
  const seoTitle = inp(S.seoTitle, 'Used as the home page title and as the fallback title', { maxlength: 90 }), meta = h('textarea', { rows: 3, maxlength: 200, placeholder: D.description }, S.metaDescription || '');
  const counter = (el, max) => { const c = h('span', { class: 'hint' }); const up = () => { c.textContent = `${el.value.length}/${max}`; }; el.addEventListener('input', up); up(); return c; };
  const imageField = (key, label, hint) => {
    const types = key === 'ogImage' ? ['image/png', 'image/jpeg', 'image/webp'] : key === 'favicon' ? ['image/png', 'image/jpeg', 'image/webp', 'image/gif'] : Object.keys(IMG_TYPES);
    const path = inp(S[key], D[key === 'ogImage' ? 'defaultOgImage' : key], { 'aria-label': `${label} (path or https address)` }), file = h('input', { type: 'file', accept: types.join(','), 'aria-label': `Upload ${label.toLowerCase()}` }), out = h('div', { 'aria-live': 'polite' });
    const prev = h('img', { alt: `${label} preview`, class: 'adm-preview', style: { maxHeight: '72px', maxWidth: '260px', display: 'none', background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: '8px', padding: '4px', objectFit: 'contain' } });
    const show = () => { const v = path.value.trim() || ''; if (v.startsWith('/') || /^https:\/\//i.test(v)) { prev.src = v; prev.style.display = ''; } else prev.style.display = 'none'; };
    prev.addEventListener('error', () => { if (prev.style.display !== 'none' && !prev.src.startsWith('blob:')) out.replaceChildren(msg('warn', 'The preview could not be loaded from this address. Check the path.')); });
    path.addEventListener('input', show); show();
    file.addEventListener('change', async () => { const f = file.files[0]; if (!f) return; const problem = await checkImageFile(f, types); if (problem) { out.replaceChildren(msg('err', problem)); file.value = ''; return; } prev.src = URL.createObjectURL(f); prev.style.display = ''; out.replaceChildren(msg('ok', `${f.name} (${fmtBytes(f.size)}) is ready. Press “Upload image”.`)); });
    const up = btn('Upload image', async () => {
      setBusy(up, true); out.replaceChildren(msg('warn', 'Uploading…'));
      try { const r = await uploadImage(file.files[0], label, types); path.value = r.url; show(); file.value = ''; out.replaceChildren(msg('ok', `Uploaded. The address ${r.url} was filled in above. Press “Save settings” to use it, then “Publish to all pages”.`)); }
      catch (x) { out.replaceChildren(msg('err', x.message)); }
      setBusy(up, false);
    });
    return { key, path, el: h('div', { class: 'field' }, h('label', {}, label, path), h('span', { class: 'hint' }, hint), h('div', { class: 'adm-actions' }, file, up), prev, out) };
  };
  const logo = imageField('logo', 'Logo', 'Shown in the header, footer and structured data. A wide transparent PNG works best (shown about 40 px high; a very small icon is used on narrow phones only for the built-in logo). Upload PNG, JPG, WebP, GIF or AVIF, or paste a path/https address (SVG addresses are allowed).');
  const hasName = h('input', { type: 'checkbox', checked: !!S.logoHasName, 'aria-label': 'My logo already includes the name' });
  const hasNameField = h('div', { class: 'field' }, h('label', { style: { display: 'flex', gap: '.5rem', alignItems: 'center' } }, hasName, 'My logo already includes the name'), h('span', { class: 'hint' }, 'Tick this for a wide logo that includes the name, so the name is not repeated as text beside it. Leave it empty for an icon-only logo. The built-in ToolHubs24 logo already includes its name.'));
  const fav = imageField('favicon', 'Favicon', 'The small browser-tab icon. A square PNG (at least 48 × 48 px) works everywhere.');
  const og = imageField('ogImage', 'Default social sharing image', 'Used when a page has no image of its own. 1200 × 630 px PNG/JPG/WebP. When set, it also replaces the built-in category sharing images (which show the old brand).');
  const soc = Object.fromEntries(SOCIALS.map(([k]) => [k, inp(social[k], 'https://')]));
  const out = h('div', { 'aria-live': 'polite' }), statusBox = h('div', {});
  const collect = () => { const o = {}; for (const [k, el] of [['brandName', brand], ['tagline', tagline], ['contactEmail', email], ['seoTitle', seoTitle], ['metaDescription', meta]]) if (el.value.trim()) o[k] = el.value.trim(); for (const f of [logo, fav, og]) if (f.path.value.trim()) o[f.key] = f.path.value.trim(); if (logo.path.value.trim() && hasName.checked) o.logoHasName = true; const s = {}; for (const [k, el] of Object.entries(soc)) if (el.value.trim()) s[k] = el.value.trim(); if (Object.keys(s).length) o.social = s; return o; };
  const renderStatus = (st2) => {
    const pub = st2.published, dom = st2.domain;
    statusBox.replaceChildren(
      h('div', { class: 'card adm-panel' }, h('h3', {}, 'Publishing status'),
        pub.upToDate ? msg('ok', `The live website uses these settings${pub.builtAt ? ` (built ${fmt(pub.builtAt)})` : ''}.`) : msg('warn', 'Saved settings are not on the live pages yet. Static pages, the header/footer, the tool pages and the sitemap are rebuilt when you publish.'),
        h('p', { class: 'hint' }, 'The blog list and articles read their text from the database, but the header, footer, title format and sharing images come from the last build, so publish after saving.'),
        h('div', { class: 'adm-actions' }, btn('Publish to all pages', async (e) => { setBusy(e.target, true); const note = msg('warn', 'Starting the build…'); statusBox.prepend(note); try { const r = await api('/settings/publish', { method: 'POST', body: {} }); note.remove(); statusBox.prepend(msg('ok', r.message)); } catch (x) { note.remove(); statusBox.prepend(msg('err', x.message)); } setBusy(e.target, false); }, 'btn-primary', st2.canPublish ? {} : { disabled: true, title: 'Add the DEPLOY_HOOK_URL secret first' })),
        st2.canPublish ? null : h('p', { class: 'hint' }, 'Publishing from this button needs a Cloudflare Pages deploy hook saved as the DEPLOY_HOOK_URL secret (free, see WEBSITE-SETTINGS.md). Until then use Cloudflare → Workers & Pages → your project → Deployments → “Retry deployment”.')),
      h('div', { class: 'card adm-panel' }, h('h3', {}, 'Primary domain (set in Cloudflare, not here)'),
        h('ul', {}, h('li', {}, `Domain used for canonical URLs, sitemaps and structured data: ${dom.runtime}`), h('li', {}, `Domain the static pages were built for: ${dom.built || 'unknown'}`), h('li', {}, `Source: ${dom.variable}`), h('li', {}, `Build reads these settings from: ${st2.settingsUrl}`)),
        h('p', { class: 'hint' }, 'To change the domain, edit the SITE_DOMAIN and SITE_URL variables in Cloudflare Pages and rebuild. Your articles, images and database stay as they are. See DOMAIN-MIGRATION.md.')),
      ...(st2.warnings || []).map((w) => msg('warn', w)));
  };
  renderStatus(st);
  const save = btn('Save settings', async () => { setBusy(save, true); out.replaceChildren(msg('warn', 'Saving…')); try { const r = await api('/settings', { method: 'PUT', body: { settings: collect() } }); out.replaceChildren(msg('ok', 'Settings saved. Press “Publish to all pages” to put them on the live pages.')); renderStatus(r); } catch (x) { out.replaceChildren(msg('err', x.message, (x.details || []).map((d) => d.message))); } setBusy(save, false); }, 'btn-primary');
  const reset = btn('Reset to built-in defaults', async () => { if (!confirm('Remove all saved website settings and go back to the built-in defaults? Nothing changes on the live pages until you publish.')) return; try { const r = await api('/settings', { method: 'PUT', body: { settings: {} } }); await viewWebsite(); root.append(msg('ok', 'Settings reset to the built-in defaults.')); } catch (x) { out.replaceChildren(msg('err', x.message)); } });
  shell('website', h('h2', {}, 'Website settings'), h('p', { class: 'hint' }, 'Rebrand the whole site without changing any code. Leave a field empty to use the built-in default shown in grey. Last saved: ' + (st.updated_at ? `${fmt(st.updated_at)} by ${st.updated_by || 'unknown'}` : 'never') + '.'), statusBox,
    h('div', { class: 'card adm-panel' }, h('h3', {}, 'Brand'), field('Brand name', brand), field('Tagline', tagline, 'Shown in the browser title of pages that have no title of their own.'), field('Contact email', email, 'Shown in the footer, legal pages and structured data. Visible to everyone.'), logo.el, hasNameField, fav.el),
    h('div', { class: 'card adm-panel' }, h('h3', {}, 'Default SEO'), field('Default SEO title', seoTitle, 'Home page title and fallback title. Aim for under 60 characters.'), h('div', { class: 'field' }, h('label', {}, 'Default meta description', meta), counter(meta, 200), h('span', { class: 'hint' }, 'Used on the home page and wherever a page has none. Aim for 70–160 characters.')), og.el),
    h('div', { class: 'card adm-panel' }, h('h3', {}, 'Social media links'), h('p', { class: 'hint' }, 'Only profiles you fill in appear in the footer and in the structured data (sameAs). Use full https:// addresses.'), ...SOCIALS.map(([k, l]) => field(l, soc[k]))),
    h('div', { class: 'adm-actions' }, save, reset), out);
}

// ---------------------------------------------------------------- backup and restore
const ACTION_LABEL = { new: 'New', conflict: 'Differs from current', unchanged: 'Identical', blocked: 'Blocked' };
async function backupPanel() {
  const wrap = h('div', {});
  const stored = h('div', {}); const out = h('div', {});
  const loadStored = async () => {
    try {
      const { items, keep } = await api('/backups');
      stored.replaceChildren(h('h4', {}, 'Stored safety backups'), h('p', { class: 'muted' }, `The newest ${keep} are kept in the database. One is created automatically before every restore.`),
        items.length ? h('table', { class: 'adm-table' }, h('thead', {}, h('tr', {}, ['Created', 'Reason', 'Articles', 'Size', ''].map((t) => h('th', {}, t)))),
          h('tbody', {}, items.map((b) => h('tr', {}, h('td', {}, fmt(b.created_at)), h('td', {}, b.reason || '–'), h('td', {}, String(b.articles)), h('td', {}, `${Math.round(b.size / 1024)} KB`), h('td', {}, h('a', { href: `/api/admin/backups/${b.id}`, download: '' }, 'Download')))))) : h('p', { class: 'muted' }, 'None yet.'));
    } catch (x) { stored.replaceChildren(msg('warn', x.status === 409 ? 'Press “Set up / update database” above once so backups can be stored, then reload this page.' : x.message)); }
  };
  const file = h('input', { type: 'file', accept: 'application/json,.json', 'aria-label': 'Backup file to restore' });
  const preview = h('div', {});
  file.addEventListener('change', async () => {
    preview.replaceChildren(); const f = file.files[0]; if (!f) return;
    if (f.size > 10_000_000) { preview.replaceChildren(msg('err', 'This file is larger than 10 MB, which is the most one restore accepts.')); return; }
    let backup; try { backup = JSON.parse(await f.text()); } catch { preview.replaceChildren(msg('err', 'This file is not valid JSON, so it cannot be a ToolHubs24 backup. Nothing was changed.')); return; }
    preview.replaceChildren(msg('ok', 'Checking the file…'));
    let r; try { r = await api('/restore/preview', { method: 'POST', body: { backup } }); } catch (x) { preview.replaceChildren(msg('err', x.message, x.details)); return; }
    if (!r.ok) { preview.replaceChildren(msg('err', 'This backup cannot be restored. Nothing was changed.', r.errors), ...(r.warnings.length ? [msg('warn', 'Notes', r.warnings)] : [])); return; }
    const S = r.summary; const mode = { v: 'skip' };
    const row = (label, o) => h('tr', {}, h('th', { scope: 'row' }, label), h('td', {}, String(o.new)), h('td', {}, String(o.conflict)), h('td', {}, String(o.unchanged ?? 0)), h('td', {}, String(o.blocked ?? 0)));
    const confirmBox = h('input', { type: 'checkbox', id: 'adm-restore-confirm' }); const go = btn('Restore now', async () => {
      if (mode.v === 'overwrite' && S.overwrites && !confirm(`Overwrite ${S.overwrites} existing record(s) with the versions in this file? A safety backup is created first.`)) return;
      setBusy(go, true);
      try {
        const res = await api('/restore', { method: 'POST', body: { backup, conflict: mode.v, confirm_overwrite: mode.v === 'overwrite' && confirmBox.checked } });
        const t = res.result; state.cats = null; state.authors = null;
        preview.replaceChildren(msg('ok', `Restore finished: ${t.articles_created} article(s) added, ${t.articles_updated} updated, ${t.articles_skipped} left as they were${t.articles_blocked ? ` (${t.articles_blocked} blocked because the address is already a redirect)` : ''}; ${t.authors_created} author(s) and ${t.categories_created} categor${t.categories_created === 1 ? 'y' : 'ies'} added.`, res.warnings),
          h('p', {}, 'The automatic safety backup of the data you had before is stored below. ', h('a', { href: `/api/admin/backups/${res.safety_backup.id}`, download: '' }, 'Download it now')), h('a', { class: 'btn btn-secondary btn-sm', href: '#/articles' }, 'View articles'));
        file.value = ''; await loadStored();
      } catch (x) { setBusy(go, false); preview.prepend(msg('err', x.message, x.details)); }
    }, 'btn-primary');
    const sync = () => { go.disabled = mode.v === 'overwrite' && S.overwrites > 0 && !confirmBox.checked; confirmRow.hidden = !(mode.v === 'overwrite' && S.overwrites > 0); };
    const radio = (v, label) => { const i = h('input', { type: 'radio', name: 'adm-restore-mode', value: v, ...(v === 'skip' ? { checked: '' } : {}) }); i.addEventListener('change', () => { mode.v = v; sync(); }); return h('label', { style: { display: 'block', margin: '.3rem 0' } }, i, ' ' + label); };
    confirmBox.addEventListener('change', sync);
    const confirmRow = h('p', { hidden: true }, h('label', {}, confirmBox, ` I understand that ${S.overwrites} existing record(s) will be overwritten.`));
    preview.replaceChildren(
      h('h4', {}, 'Preview: nothing has been changed yet'), h('p', { class: 'muted' }, `Backup made ${r.exported_at ? fmt(r.exported_at) : '(date unknown)'} · format version ${r.version}`),
      h('table', { class: 'adm-table' }, h('thead', {}, h('tr', {}, ['Records', 'New', 'Differ from current', 'Identical', 'Blocked'].map((t) => h('th', { scope: 'col' }, t)))), h('tbody', {}, row('Articles', S.articles), row('Authors', S.authors), row('Categories', S.categories))),
      h('p', {}, `Tags used by these articles: ${r.tags}. Images: ${S.images.present} already in the library, ${S.images.restorable} will be re-linked from storage, ${S.images.missing} file(s) are not in storage (those articles will have no featured image until you upload the files).`),
      ...(r.warnings.length ? [msg('warn', 'Notes', r.warnings)] : []),
      h('div', { style: { overflowX: 'auto', maxHeight: '18rem' } }, h('table', { class: 'adm-table' }, h('thead', {}, h('tr', {}, ['Article', 'Address', 'Status', 'Result', 'What differs'].map((t) => h('th', { scope: 'col' }, t)))),
        h('tbody', {}, r.articles.map((a) => h('tr', {}, h('td', {}, a.title), h('td', {}, a.slug), h('td', {}, a.status), h('td', {}, ACTION_LABEL[a.action] + (a.image_missing ? ' · image file missing' : '')), h('td', {}, a.reason || (a.changes || []).join(', ') || '–')))))),
      h('fieldset', {}, h('legend', {}, 'When an article, author or category already exists'), radio('skip', 'Keep what is on the site and only add what is missing (safe, recommended)'), radio('overwrite', 'Replace existing items with the version in this file')),
      confirmRow, h('p', { class: 'muted' }, 'Before anything is written, the current content is saved automatically as a safety backup. The restore is applied all at once: if it fails, nothing changes. Addresses (slugs) are never duplicated.'), go);
    sync();
  });
  const createNow = btn('Create a stored backup now', async (e) => { setBusy(e.target, true); try { await api('/backups', { method: 'POST', body: {} }); out.replaceChildren(msg('ok', 'Backup stored.')); await loadStored(); } catch (x) { out.replaceChildren(msg('err', x.message)); } setBusy(e.target, false); });
  wrap.append(h('div', { class: 'card adm-panel' }, h('h3', {}, 'Backup'),
    h('p', {}, 'Download all articles, SEO settings, categories, tags, authors, redirects and the image list as one JSON file. API key secrets are never included.'),
    msg('warn', 'Image files are NOT inside the JSON file. They stay in R2 (or the database fallback) and need their own backup: download them from the Media library, or copy the R2 bucket. Without the files, restored articles keep their text and SEO data but lose their featured images.'),
    h('div', { class: 'adm-actions' }, h('a', { class: 'btn btn-secondary', href: '/api/admin/export', download: '' }, 'Download full backup (JSON)'), createNow), out, stored,
    h('p', { class: 'muted' }, 'Cloudflare D1 also keeps 30 days of point-in-time history (Time Travel) that you can restore from the Cloudflare dashboard.')),
    h('div', { class: 'card adm-panel' }, h('h3', {}, 'Restore from a backup'), h('p', {}, 'Choose a backup file you downloaded earlier. You will see a preview first; nothing is written until you press “Restore now”.'),
      h('label', { class: 'field' }, 'Backup file (.json) ', file), preview));
  await loadStored(); return wrap;
}

// ---------------------------------------------------------------- router
async function render() {
  const hash = location.hash.replace(/^#\/?/, ''); const [pathPart, query] = hash.split('?'); const parts = pathPart.split('/').filter(Boolean);
  try {
    if (!parts.length) await viewDashboard();
    else if (parts[0] === 'articles' && parts[1]) await viewEditor(parts[1]);
    else if (parts[0] === 'articles') await viewArticles(query);
    else if (parts[0] === 'media') await viewMedia();
    else if (parts[0] === 'people') await viewPeople();
    else if (parts[0] === 'api') await viewApi();
    else if (parts[0] === 'website') await viewWebsite();
    else if (parts[0] === 'settings') await viewSettings();
    else await viewDashboard();
  } catch (e) { shell('', msg('err', e.message, e.details)); }
}
let lastHash = location.hash;
window.addEventListener('hashchange', () => { if (state.dirty && !confirm('You have unsaved changes. Leave this page?')) { history.replaceState(null, '', lastHash || '#/'); return; } state.dirty = false; lastHash = location.hash; render(); });
window.addEventListener('beforeunload', (e) => { if (state.dirty) { e.preventDefault(); e.returnValue = ''; } });
const note = sessionStorage.getItem('toolhub-admin-note'); sessionStorage.removeItem('toolhub-admin-note');
loadSession().then(async () => { await render(); if (note) root.prepend(msg('warn', note)); });
