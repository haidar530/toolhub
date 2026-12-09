// Shared page picker for the PDF page tools (split, remove, extract, rotate).
// Shows lazy-rendered thumbnails, click-to-select, select all / deselect all / invert, a manual range box that stays in sync,
// a live count, and clear validation messages (invalid, duplicate and out-of-range pages).
import { h, button, field } from '../ui.js';
import { parsePageRanges } from '../../engines/pdf-processing/pdf.js';

/** Turn an ordered list of 0-based indices into a compact range string such as "1-3, 5, 8-9" (runs are consecutive ascending pages). */
export function formatRanges(order) {
  const out = []; let i = 0;
  while (i < order.length) { let j = i; while (j + 1 < order.length && order[j + 1] === order[j] + 1) j++; out.push(j > i ? `${order[i] + 1}-${order[j] + 1}` : `${order[i] + 1}`); i = j + 1; }
  return out.join(', ');
}
/** Parse a range string and also report duplicates and the first problem. Never throws. */
export function analyseRanges(text, total) {
  const s = String(text || '').trim();
  if (!s) return { pages: [], duplicates: [], error: null, empty: true };
  try {
    const unique = parsePageRanges(s, total); const all = [];
    for (const raw of s.toLowerCase().split(',')) { const t = raw.trim().replace(/\s+/g, ''); if (!t) continue; try { all.push(...parsePageRanges(t, total)); } catch { /* reported below */ } }
    const seen = new Set(), dup = new Set(); for (const p of all) { if (seen.has(p)) dup.add(p + 1); seen.add(p); }
    return { pages: unique, duplicates: [...dup].sort((a, b) => a - b), error: null, empty: false };
  } catch (e) { return { pages: [], duplicates: [], error: e.message, empty: false }; }
}

/**
 * opts: { bytes, total, label, initialText, rotatable, getAngle(): number, badge(pageIdx)->string|null, onChange(pages), selectable }
 * Returns { el, pages(), set(order), pageInfo }.
 */
export function pagePicker(opts) {
  const { bytes, total, label = 'Pages', selectable = true } = opts;
  let order = [], doc = null, destroyed = false, ready = null; const cells = [], rotations = new Array(total).fill(0), rendered = new Set();
  const note = h('div', { class: 'status warn', role: 'status', hidden: true });
  const count = h('span', { class: 'pp-count', 'aria-live': 'polite' });
  const text = h('input', { type: 'text', 'aria-label': `${label} (page numbers and ranges)`, placeholder: '1-3, 5, 8-', value: '', autocomplete: 'off', spellcheck: false });
  const grid = h('div', { class: `pp-grid${total > 30 ? ' pp-scroll' : ''}`, role: 'group', 'aria-label': 'Page thumbnails. Press a page to select or unselect it.' });

  function showNote(kind, msg) { note.hidden = !msg; note.className = `status ${kind}`; note.replaceChildren(msg ? h('span', {}, msg) : ''); }
  function refresh(fromText = false) {
    const sel = new Set(order);
    cells.forEach((c, i) => {
      c.btn.setAttribute('aria-pressed', String(sel.has(i))); c.btn.classList.toggle('on', sel.has(i));
      const b = opts.badge ? opts.badge(i) : null; c.badge.textContent = b || ''; c.badge.hidden = !b; applyRotation(i);
    });
    count.textContent = `${order.length} of ${total} page${total === 1 ? '' : 's'} selected`;
    if (!fromText) text.value = formatRanges(order);
    opts.onChange?.(order.slice());
  }
  function set(next, fromText = false) { order = next.slice(); refresh(fromText); }
  text.addEventListener('input', () => {
    const r = analyseRanges(text.value, total); text.setAttribute('aria-invalid', String(!!r.error));
    if (r.error) { showNote('err', r.error); return; }
    showNote('warn', r.duplicates.length ? `Page${r.duplicates.length > 1 ? 's' : ''} ${r.duplicates.join(', ')} ${r.duplicates.length > 1 ? 'appear' : 'appears'} more than once. Each page is used only once.` : '');
    set(r.pages, true);
  });
  const all = () => set([...Array(total).keys()]), none = () => { showNote('', ''); text.removeAttribute('aria-invalid'); set([]); };
  const invert = () => { const s = new Set(order); set([...Array(total).keys()].filter((i) => !s.has(i))); };
  const odd = () => set([...Array(total).keys()].filter((i) => i % 2 === 0)), even = () => set([...Array(total).keys()].filter((i) => i % 2 === 1));

  function applyRotation(i) {
    const c = cells[i]; if (!c.canvas) return;
    const extra = opts.rotatable && order.includes(i) ? (opts.getAngle?.() || 0) : 0, rot = (((rotations[i] + extra) % 360) + 360) % 360;
    const cw = c.box.clientWidth || 120, ch = c.box.clientHeight || 150, w = c.canvas.width / (c.dpr || 1), hh = c.canvas.height / (c.dpr || 1);
    const swap = extra % 180 !== 0, ew = swap ? hh : w, eh = swap ? w : hh, s = Math.min(1, (cw - 6) / ew, (ch - 6) / eh);
    c.canvas.style.width = `${w}px`; c.canvas.style.height = `${hh}px`; c.canvas.style.transform = `rotate(${extra}deg) scale(${s})`;
    c.tag.textContent = opts.rotatable ? (extra ? `${((rotations[i] % 360) + 360) % 360}° → ${rot}°` : `${rot}°`) : '';
  }
  async function renderCell(i) {
    if (rendered.has(i) || destroyed) return; rendered.add(i);
    try {
      await ready; if (!doc) throw new Error('no document');
      const page = await doc.getPage(i + 1); rotations[i] = page.rotate || 0; const v1 = page.getViewport({ scale: 1 }), scale = Math.min(160 / v1.width, 190 / v1.height), dpr = Math.min(2, window.devicePixelRatio || 1);
      const vp = page.getViewport({ scale: scale * dpr }), c = document.createElement('canvas'); c.width = Math.max(1, Math.floor(vp.width)); c.height = Math.max(1, Math.floor(vp.height));
      const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); await page.render({ canvasContext: g, viewport: vp }).promise; page.cleanup();
      if (destroyed) return; const cell = cells[i]; cell.dpr = dpr; cell.canvas = c; c.setAttribute('aria-hidden', 'true'); cell.box.replaceChildren(c); applyRotation(i);
    } catch { cells[i].box.textContent = '?'; }
  }
  for (let i = 0; i < total; i++) {
    const box = h('span', { class: 'pp-box' }, h('span', { class: 'pp-ph' }, '…')), badge = h('span', { class: 'pp-badge', hidden: true }), tag = h('span', { class: 'pp-tag' });
    const btn = h('button', { type: 'button', class: 'pp-cell', 'aria-pressed': 'false', 'aria-label': `Page ${i + 1}`, disabled: !selectable }, box, badge, h('span', { class: 'pp-num' }, `${i + 1}`), tag);
    btn.addEventListener('click', () => { const at = order.indexOf(i); if (at >= 0) set(order.filter((x) => x !== i)); else set([...order, i]); showNote('', ''); text.removeAttribute('aria-invalid'); });
    cells.push({ btn, box, badge, tag }); grid.append(btn);
  }
  const io = typeof IntersectionObserver === 'function' ? new IntersectionObserver((es) => { for (const e of es) if (e.isIntersecting) { io.unobserve(e.target); renderCell(Number(e.target.dataset.i)); } }, { rootMargin: '300px' }) : null;
  cells.forEach((c, i) => { c.btn.dataset.i = i; if (io) io.observe(c.btn); });
  ready = (async () => { try { const { openPdfJs } = await import('./_pdf.js'); doc = await openPdfJs(bytes); } catch { doc = null; grid.prepend(h('p', { class: 'hint' }, 'Thumbnails are not available for this file, but you can still type page numbers above.')); } })();
  if (!io) ready.then(async () => { for (let i = 0; i < total; i++) await renderCell(i); });

  const tools = h('div', { class: 'actions pp-tools' }, ...(selectable ? [button('Select all', all, 'btn-secondary btn-sm'), button('Deselect all', none, 'btn-secondary btn-sm'), button('Invert', invert, 'btn-secondary btn-sm'), ...(total > 1 ? [button('Odd pages', odd, 'btn-secondary btn-sm'), button('Even pages', even, 'btn-secondary btn-sm')] : [])] : []));
  const textField = field(label, text, 'Type page numbers or ranges, or press the thumbnails. “last” means the final page.');
  const el = h('div', { class: 'pp' }, textField, tools, count, note, grid);
  const setSelectable = (v) => { cells.forEach((c) => { c.btn.disabled = !v; }); tools.hidden = !v; textField.hidden = !v; count.hidden = !v; if (!v) showNote('', ''); };
  if (opts.initialText) { text.value = opts.initialText; text.dispatchEvent(new Event('input')); } else refresh();
  return { el, setSelectable, pages: () => order.slice(), set, text, refresh: () => refresh(true), destroy() { destroyed = true; io?.disconnect(); doc?.destroy?.(); }, get rotations() { return rotations; } };
}
