// Global site behaviour: theme, navigation, dropdowns, instant search. No heavy dependencies.
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];

// ---- Theme
function setTheme(t) { document.documentElement.setAttribute('data-theme', t); try { localStorage.setItem('theme', t); } catch {} }
$$('[data-theme-toggle]').forEach((b) => b.addEventListener('click', () => setTheme(document.documentElement.getAttribute('data-theme') === 'dark' ? 'light' : 'dark')));
matchMedia('(prefers-color-scheme: dark)').addEventListener?.('change', (e) => { try { if (!localStorage.getItem('theme')) document.documentElement.setAttribute('data-theme', e.matches ? 'dark' : 'light'); } catch {} });

// ---- Mobile menu + dropdown
const nav = $('#site-nav'); const mt = $('[data-menu-toggle]');
const setMenu = (o) => { nav.classList.toggle('open', o); document.body.classList.toggle('menu-open', o); mt?.setAttribute('aria-expanded', o); mt?.setAttribute('aria-label', o ? 'Close menu' : 'Open menu'); };
mt?.addEventListener('click', () => setMenu(!nav.classList.contains('open')));
nav?.addEventListener('click', (e) => { if (e.target.closest('a')) setMenu(false); });
document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && nav?.classList.contains('open')) { setMenu(false); mt?.focus(); } });
matchMedia('(min-width:821px)').addEventListener?.('change', (e) => { if (e.matches) setMenu(false); });
const dd = $('.dropdown'); const ddBtn = $('.dropdown .nav-btn');
const ddSet = (o) => { dd.classList.toggle('open', o); ddBtn.setAttribute('aria-expanded', o); };
ddBtn?.addEventListener('click', () => ddSet(!dd.classList.contains('open')));
document.addEventListener('click', (e) => { if (dd && !dd.contains(e.target)) ddSet(false); });
dd?.addEventListener('keydown', (e) => { if (e.key === 'Escape') { ddSet(false); ddBtn.focus(); } });
dd?.addEventListener('focusout', (e) => { if (!dd.contains(e.relatedTarget)) ddSet(false); });
if (matchMedia('(max-width:820px)').matches) ddSet(true);

// ---- Search
let indexP;
const loadIndex = () => (indexP ||= fetch('/search-index.json').then((r) => r.json()).catch(() => []));
export function score(item, q) {
  const terms = q.toLowerCase().split(/\s+/).filter(Boolean);
  if (!terms.length) return 0;
  let total = 0;
  for (const t of terms) {
    const name = item.name.toLowerCase();
    let s = 0;
    if (name.startsWith(t)) s = 5; else if (name.split(/\W+/).some((w) => w.startsWith(t))) s = 4; else if (name.includes(t)) s = 3;
    else if (item.keywords.some((k) => k.startsWith(t))) s = 2.5; else if (item.keywords.some((k) => k.includes(t))) s = 1.5;
    else if (item.category.toLowerCase().includes(t)) s = 1; else if (item.description.toLowerCase().includes(t)) s = 0.5;
    if (!s) return 0;
    total += s;
  }
  return total;
}
export const search = (index, q, limit = 8) => index.map((i) => [score(i, q), i]).filter(([s]) => s > 0).sort((a, b) => b[0] - a[0] || a[1].name.localeCompare(b[1].name)).slice(0, limit).map(([, i]) => i);

function renderResults(ul, items, q, live) {
  ul.replaceChildren();
  if (!q) { live && (live.textContent = ''); return; }
  if (!items.length) {
    const li = document.createElement('li'); li.className = 'empty'; li.textContent = `No tools found for “${q}”. Try a different word, like “pdf”, “image” or “calculator”.`; li.setAttribute('role', 'presentation'); ul.append(li);
    live && (live.textContent = 'No results'); return;
  }
  items.forEach((it, i) => {
    const li = document.createElement('li'); li.setAttribute('role', 'presentation');
    const a = document.createElement('a'); a.href = it.url; a.setAttribute('role', 'option'); a.id = `${ul.id}-o${i}`; a.setAttribute('aria-selected', i === 0 ? 'true' : 'false');
    const box = document.createElement('div');
    const n = document.createElement('div'); n.className = 'r-name'; n.textContent = it.name;
    const s = document.createElement('div'); s.className = 'r-sub'; s.textContent = `${it.category} · ${it.description}`;
    box.append(n, s); a.append(box); li.append(a); ul.append(li);
  });
  live && (live.textContent = `${items.length} result${items.length === 1 ? '' : 's'}`);
}
function wireCombo(input, ul, live) {
  let items = [], active = 0;
  // aria-expanded mirrors whether the result list is showing options; the active option is only referenced while it is open
  const sync = () => { const open = !ul.hidden && !!$$('a', ul).length; input.setAttribute('aria-expanded', open ? 'true' : 'false'); if (!open) input.removeAttribute('aria-activedescendant'); else { const a = $$('a', ul)[active]; if (a) input.setAttribute('aria-activedescendant', a.id); } };
  const setActive = (i) => { const as = $$('a', ul); if (!as.length) return; active = (i + as.length) % as.length; as.forEach((a, k) => a.setAttribute('aria-selected', k === active)); input.setAttribute('aria-activedescendant', as[active].id); as[active].scrollIntoView({ block: 'nearest' }); };
  input.addEventListener('input', async () => { const q = input.value.trim(); const idx = await loadIndex(); items = search(idx, q); active = 0; renderResults(ul, items, q, live); ul.hidden = !q; sync(); });
  input.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowDown') { e.preventDefault(); setActive(active + 1); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setActive(active - 1); }
    else if (e.key === 'Enter' && items.length) { const a = $$('a', ul)[active]; if (a) { e.preventDefault(); location.href = a.href; } }
    else if (e.key === 'Escape' && input.getAttribute('aria-expanded') === 'true' && !input.closest('dialog')) { e.preventDefault(); ul.hidden = true; sync(); }
  });
  input.addEventListener('blur', () => { if (!input.closest('dialog')) setTimeout(() => { if (document.activeElement !== input && !ul.contains(document.activeElement)) { ul.hidden = true; sync(); } }, 150); });
  input.addEventListener('focus', () => { if (input.value.trim() && $$('a', ul).length) { ul.hidden = false; sync(); } });
  return sync;
}
const dlg = $('#search-dialog');
if (dlg) {
  const input = $('#search-input'), ul = $('#search-results'), live = $('#search-live');
  const sync = wireCombo(input, ul, live); dlg.addEventListener('close', () => { ul.hidden = true; sync(); });
  const open = () => { if (!dlg.open) dlg.showModal?.(); input.focus(); input.select(); loadIndex(); if (input.value.trim() && $$('a', ul).length) { ul.hidden = false; sync(); } };
  $$('[data-search-open]').forEach((b) => b.addEventListener('click', open));
  dlg.addEventListener('click', (e) => { if (e.target === dlg) dlg.close(); });
  document.addEventListener('keydown', (e) => { if (e.key === '/' && !/INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName) && !document.activeElement.isContentEditable) { e.preventDefault(); open(); } });
}
const hero = $('[data-hero-search]');
if (hero) { const i = $('input', hero), ul = $('ul', hero); ul.hidden = true; wireCombo(i, ul); i.addEventListener('focus', loadIndex, { once: true }); }

// ---- Directory filtering (All Tools + category pages)
const dirInput = $('[data-dir-search]');
if (dirInput) {
  const grid = $('[data-dir-grid]'); const empty = $('[data-dir-empty]'); const live = $('[data-dir-live]');
  if (grid) {
    const cards = $$('a.card', grid); let cat = '';
    const apply = () => {
      const terms = dirInput.value.toLowerCase().split(/\s+/).filter(Boolean); let n = 0;
      cards.forEach((c) => { const ok = (!cat || c.dataset.cat === cat) && terms.every((t) => c.dataset.text.includes(t)); c.hidden = !ok; if (ok) n++; });
      if (empty) empty.hidden = n > 0; if (live) live.textContent = `${n} tool${n === 1 ? '' : 's'} shown`;
      const cnt = $('[data-count]'); if (cnt && !terms.length && !cat) cnt.textContent = cards.length;
    };
    $$('[data-cat]').filter((b) => b.tagName === 'BUTTON').forEach((b) => b.addEventListener('click', () => { cat = b.dataset.cat; $$('[data-cat]').filter((x) => x.tagName === 'BUTTON').forEach((x) => x.setAttribute('aria-pressed', x === b)); apply(); }));
    dirInput.addEventListener('input', apply);
    const q = new URLSearchParams(location.search).get('q'); if (q) { dirInput.value = q; apply(); }
  }
}

// Search forms without an action (directory/category filters) must not submit.
$$('form[role="search"]:not([action])').forEach((f) => f.addEventListener('submit', (e) => e.preventDefault()));

// Contact page: "Copy email address" (progressive enhancement; the address is also selectable text and a mailto link)
$$('[data-copy-text]').forEach((b) => b.addEventListener('click', async () => {
  const text = b.getAttribute('data-copy-text'); const out = b.parentElement.querySelector('[data-copy-status]');
  let ok = false;
  try { await navigator.clipboard.writeText(text); ok = true; } catch {
    try { const t = document.createElement('textarea'); t.value = text; t.setAttribute('readonly', ''); t.style.position = 'fixed'; t.style.opacity = '0'; document.body.append(t); t.select(); ok = document.execCommand('copy'); t.remove(); } catch { ok = false; }
  }
  if (out) out.textContent = ok ? 'Copied to clipboard.' : 'Could not copy automatically. Select the address and copy it.';
}));
