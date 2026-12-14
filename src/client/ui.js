// Tiny DOM helper library for tool UIs. Never uses innerHTML with dynamic data.
import { buildFileName, zipEntryNames } from '../engines/filename.js';
export function h(tag, attrs, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v == null || v === false) continue;
    if (k === 'class') el.className = v;
    else if (k === 'text') el.textContent = v;
    else if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2).toLowerCase(), v);
    else if (k === 'style' && typeof v === 'object') Object.assign(el.style, v);
    else if (k in el && k !== 'list' && k !== 'form') { try { el[k] = v; } catch { el.setAttribute(k, v); } }
    else el.setAttribute(k, v === true ? '' : v);
  }
  for (const kid of kids.flat(Infinity)) if (kid != null && kid !== false) el.append(kid.nodeType ? kid : document.createTextNode(String(kid)));
  return el;
}
let uid = 0;
export const nextId = (p = 'f') => `${p}${++uid}`;
export const $ = (sel, root = document) => root.querySelector(sel);

export function fmtBytes(n) {
  if (!Number.isFinite(n)) return '–';
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(n < 10240 ? 2 : 1)} KB`;
  return `${(n / 1048576).toFixed(2)} MB`;
}
export const pct = (a, b) => (a > 0 ? Math.round((1 - b / a) * 1000) / 10 : 0);

/** Form field: label + control + optional hint. */
export function field(label, control, hint) {
  if (!control.id) control.id = nextId();
  return h('div', { class: 'field' }, h('label', { for: control.id }, label), control, hint ? h('span', { class: 'hint' }, hint) : null);
}
export const button = (text, onClick, cls = 'btn-secondary', attrs = {}) => h('button', { type: 'button', class: `btn ${cls}`, onclick: onClick, ...attrs }, text);
export const stat = (label, value) => h('div', { class: 'stat' }, h('b', {}, value), h('span', {}, label));

/** Status message region (screen-reader friendly). */
export function statusBox() {
  const el = h('div', { role: 'status', 'aria-live': 'polite' });
  el.set = (type, msg) => {
    el.replaceChildren();
    if (!msg) return;
    const label = { ok: 'Success: ', err: 'Error: ', warn: 'Notice: ', info: '' }[type] || '';
    el.append(h('div', { class: `status ${type}` }, h('span', {}, h('strong', {}, label), msg)));
  };
  el.clear = () => el.replaceChildren();
  return el;
}
export function progressBar() {
  const inner = h('div');
  const el = h('div', { class: 'progress', role: 'progressbar', 'aria-valuemin': 0, 'aria-valuemax': 100, 'aria-valuenow': 0, hidden: true }, inner);
  el.set = (p, show = true) => { el.hidden = !show; inner.style.width = `${Math.round(p * 100)}%`; el.setAttribute('aria-valuenow', Math.round(p * 100)); };
  return el;
}

/** Tracks object URLs so they can be revoked. */
export function urlTracker() {
  const set = new Set();
  return {
    make(blob) { const u = URL.createObjectURL(blob); set.add(u); return u; },
    revoke(u) { if (set.delete(u)) URL.revokeObjectURL(u); },
    revokeAll() { set.forEach((u) => URL.revokeObjectURL(u)); set.clear(); },
  };
}
// Custom output file name (typed by the visitor in the "Output file name" field that tool-page.js adds above tools that download files).
const outputName = { value: '', onSaved: null };
export const setOutputName = (v) => { outputName.value = String(v ?? ''); };
export const getOutputName = () => outputName.value;
export const onFileSaved = (fn) => { outputName.onSaved = fn; };
/** The name a file will really get: the tool's own name, or the visitor's name + the correct extension (numbered for several files). */
export const outName = (original, opts) => buildFileName(original, outputName.value, opts);
/** Names for the entries of a ZIP (numbered when a custom name is typed, otherwise the tool's own names). */
export const zipNames = (originals) => zipEntryNames(originals, outputName.value);
/** ZIP archive name: the custom name (+ .zip) or the tool's default. */
export const zipName = (fallback) => buildFileName(fallback.endsWith('.zip') ? fallback : fallback + '.zip', outputName.value);
export function download(blob, filename, opts) {
  const finalName = opts?.keep ? filename : outName(filename, opts); // keep: the exact name matters (favicon.ico, site.webmanifest ...)
  const url = URL.createObjectURL(blob);
  const a = h('a', { href: url, download: finalName, style: { display: 'none' } });
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
  outputName.onSaved?.(finalName);
}
/** The "Output file name" control. Returns the element; typing updates the name used by every download on the page. */
export function outputNameField() {
  const input = h('input', { type: 'text', id: 'output-name', class: 'input', dir: 'auto', maxLength: 120, autocomplete: 'off', spellcheck: false, placeholder: 'Leave empty for the automatic name', 'aria-describedby': 'output-name-hint' });
  const saved = h('div', { class: 'hint output-name-saved', 'aria-live': 'polite' });
  input.addEventListener('input', () => { setOutputName(input.value); saved.textContent = ''; });
  onFileSaved((n) => { saved.textContent = `Saved as: ${n}`; });
  return h('div', { class: 'field output-name' }, h('label', { for: 'output-name' }, 'Output file name (optional)'), input,
    h('span', { class: 'hint', id: 'output-name-hint' }, 'The correct extension (.pdf, .jpg, .txt …) is added for you. Any language works, including Urdu and Arabic. With several files you get My name-1, My name-2 …'), saved);
}
export async function copyText(text) {
  try { await navigator.clipboard.writeText(text); return true; } catch {
    const ta = h('textarea', { style: { position: 'fixed', opacity: 0 } }); ta.value = text; document.body.append(ta); ta.select();
    let ok = false; try { ok = document.execCommand('copy'); } catch {} ta.remove(); return ok;
  }
}
/** Copy button that flashes feedback. getText may be a function. */
export function copyButton(getText, label = 'Copy') {
  const b = button(label, async () => {
    const ok = await copyText(typeof getText === 'function' ? getText() : getText);
    b.textContent = ok ? 'Copied!' : 'Copy failed'; setTimeout(() => (b.textContent = label), 1500);
  });
  return b;
}

/** Magic-byte file type detection. Returns a lowercase type name or ''. */
export async function sniff(file) {
  const b = new Uint8Array(await file.slice(0, 32).arrayBuffer());
  const s = (i, str) => [...str].every((c, k) => b[i + k] === c.charCodeAt(0));
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return 'jpeg';
  if (b[0] === 0x89 && s(1, 'PNG')) return 'png';
  if (s(0, 'GIF8')) return 'gif';
  if (s(0, 'RIFF') && s(8, 'WEBP')) return 'webp';
  if (s(0, 'BM')) return 'bmp';
  if (s(4, 'ftyp')) { const brand = String.fromCharCode(...b.slice(8, 12)); if (/^(heic|heix|hevc|hevx|heim|heis|mif1|msf1)/.test(brand)) return 'heic'; if (/^avi[fs]/.test(brand)) return 'avif'; }
  if (s(0, '%PDF')) return 'pdf';
  if (s(0, 'PK')) return 'zip';
  if (b[0] === 0 && b[1] === 0 && b[2] === 1 && b[3] === 0) return 'ico';
  const head = new TextDecoder().decode(b).trimStart().toLowerCase();
  if (head.startsWith('<svg') || head.startsWith('<?xml')) return 'svg';
  return '';
}

/** Drag-and-drop file chooser. onFiles(File[]) is called with accepted files. */
export function dropzone({ accept = '', multiple = false, title = 'Drop a file here or click to choose', hint = '', onFiles, maxBytes }) {
  const input = h('input', { type: 'file', accept, multiple, class: 'sr-only', tabIndex: -1, 'aria-hidden': 'true' });
  const msg = statusBox();
  const zone = h('div', { class: 'dropzone', role: 'button', tabIndex: 0 }, h('strong', {}, title), h('p', {}, hint));
  const take = (list) => {
    let files = [...list];
    if (!files.length) return;
    if (!multiple) files = files.slice(0, 1);
    if (maxBytes) {
      const big = files.filter((f) => f.size > maxBytes);
      if (big.length) { msg.set('err', `${big.map((f) => f.name).join(', ')} is larger than the ${fmtBytes(maxBytes)} limit for this tool.`); files = files.filter((f) => f.size <= maxBytes); }
      else msg.clear();
    }
    if (files.length) onFiles(files);
  };
  zone.addEventListener('click', () => input.click());
  zone.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); input.click(); } });
  input.addEventListener('change', () => { take(input.files); input.value = ''; });
  ['dragenter', 'dragover'].forEach((ev) => zone.addEventListener(ev, (e) => { e.preventDefault(); zone.classList.add('drag'); }));
  ['dragleave', 'drop'].forEach((ev) => zone.addEventListener(ev, (e) => { e.preventDefault(); zone.classList.remove('drag'); }));
  zone.addEventListener('drop', (e) => take(e.dataTransfer.files));
  const wrap = h('div', {}, zone, input, msg);
  wrap.zone = zone; wrap.msg = msg;
  return wrap;
}

export function previewBox(child) { return h('div', { class: 'preview' }, child); }
export function selectEl(options, value) {
  const s = h('select', {}, options.map(([v, l]) => h('option', { value: v }, l ?? v)));
  if (value != null) s.value = value;
  return s;
}
export function numberInput(value, { min, max, step = 'any' } = {}) {
  return h('input', { type: 'number', value, min, max, step, inputmode: 'decimal' });
}
export const baseName = (name) => name.replace(/\.[^.]+$/, '').replace(/[^\p{L}\p{N}\p{M}_\-. \u200c\u200d]+/gu, '_') || 'file';
export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
export function seg(options, value, onChange, label) {
  const root = h('div', { class: 'seg', role: 'group', 'aria-label': label });
  let cur = value;
  const btns = options.map(([v, l]) => h('button', { type: 'button', 'aria-pressed': String(v === cur), onclick: () => { cur = v; btns.forEach((b, i) => b.setAttribute('aria-pressed', String(options[i][0] === v))); onChange(v); } }, l));
  root.append(...btns); root.get = () => cur;
  return root;
}

// ---------------------------------------------------------------------------------------------
// Sliders. Every <input type="range"> in a tool is upgraded automatically (see tool-page.js) so that it always has
// a visible label, a live numeric value with its unit, an editable number box that stays in sync, validation and clamping.
// Tools can set data-unit ("%", "px", "°", ...) and data-label on the range input; programmatic .value changes are mirrored too.
const nativeValue = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value');
const decimals = (step) => { const s = String(step || ''); return /\./.test(s) ? s.split('.')[1].length : 0; };
export function enhanceRange(r) {
  if (!r || r.dataset.enhanced) return; r.dataset.enhanced = '1';
  const min = r.min === '' ? 0 : Number(r.min), max = r.max === '' ? 100 : Number(r.max), step = r.step && r.step !== 'any' ? Number(r.step) : 1, dec = decimals(r.step);
  const label = r.dataset.label || r.getAttribute('aria-label') || '', unit = r.dataset.unit || '';
  if (!r.id) r.id = nextId('r');
  const hasLabel = !!r.closest('label') || !!document.querySelector(`label[for="${CSS.escape(r.id)}"]`);
  const fmt = (v) => (dec ? Number(v).toFixed(dec) : String(Math.round(Number(v))));
  const num = h('input', { type: 'number', class: 'slider-num', min, max, step: r.step || 'any', inputmode: 'decimal', value: fmt(r.value), 'aria-label': `${label || 'Value'} (type a number from ${min} to ${max}${unit ? ' ' + unit : ''})` });
  const msg = h('span', { class: 'slider-msg', role: 'status', hidden: true });
  const box = h('span', { class: 'slider-box' }, num, unit ? h('span', { class: 'slider-unit', 'aria-hidden': 'true' }, unit) : null);
  const wrap = h('div', { class: 'slider' });
  r.replaceWith(wrap);
  if (!hasLabel && label) wrap.append(h('label', { class: 'slider-label', for: r.id }, label));
  const line = h('div', { class: 'slider-line' }, r, box); wrap.append(line, msg);
  r.setAttribute('aria-valuetext', `${fmt(r.value)}${unit ? ' ' + unit : ''}`);
  const sync = () => { const v = fmt(r.value); if (document.activeElement !== num) num.value = v; r.setAttribute('aria-valuetext', `${v}${unit ? ' ' + unit : ''}`); };
  Object.defineProperty(r, 'value', { configurable: true, get() { return nativeValue.get.call(this); }, set(v) { nativeValue.set.call(this, v); num.value = fmt(nativeValue.get.call(this)); msg.hidden = true; num.removeAttribute('aria-invalid'); r.setAttribute('aria-valuetext', `${num.value}${unit ? ' ' + unit : ''}`); } });
  r.addEventListener('input', () => { sync(); msg.hidden = true; num.removeAttribute('aria-invalid'); });
  const range = `from ${min} to ${max}${unit ? ' ' + unit : ''}`;
  num.addEventListener('input', () => {
    const t = num.value.trim(); const v = Number(t);
    if (t === '' || !Number.isFinite(v)) { num.setAttribute('aria-invalid', 'true'); msg.hidden = false; msg.textContent = `Enter a number ${range}.`; return; }
    if (v < min || v > max) { num.setAttribute('aria-invalid', 'true'); msg.hidden = false; msg.textContent = `${label || 'Value'} must be ${range}.`; return; }
    num.removeAttribute('aria-invalid'); msg.hidden = true; nativeValue.set.call(r, v); r.dispatchEvent(new Event('input', { bubbles: true }));
  });
  num.addEventListener('change', () => { // leaving the box: snap to a valid value
    const v = Number(num.value.trim()); let c = Number.isFinite(v) && num.value.trim() !== '' ? Math.min(max, Math.max(min, v)) : Number(r.value);
    const adjusted = !(Number.isFinite(v) && num.value.trim() !== '') || c !== v;
    nativeValue.set.call(r, c); num.value = fmt(nativeValue.get.call(r)); num.removeAttribute('aria-invalid');
    if (adjusted) { msg.hidden = false; msg.textContent = `Adjusted to ${num.value}${unit ? ' ' + unit : ''}, the allowed ${range.replace('from', 'range:')}.`; } else msg.hidden = true;
    r.dispatchEvent(new Event('input', { bubbles: true }));
  });
  void step;
}
// Colour inputs: every <input type="color"> gets an editable HEX box that stays in sync (typing an invalid HEX shows a message).
const hexNorm = (t) => { let v = String(t).trim().replace(/^#/, ''); if (/^[0-9a-f]{3}$/i.test(v)) v = v.split('').map((c) => c + c).join(''); return /^[0-9a-f]{6}$/i.test(v) ? '#' + v.toLowerCase() : null; };
export function enhanceColor(c) {
  if (!c || c.dataset.enhanced || c.closest('.colorpair')) return; c.dataset.enhanced = '1';
  const label = c.getAttribute('aria-label') || (c.closest('label')?.firstChild?.textContent || '').trim() || 'Colour';
  const hex = h('input', { type: 'text', class: 'mono hex-box', value: c.value.toUpperCase(), maxlength: 7, spellcheck: 'false', autocomplete: 'off', 'aria-label': `${label} (HEX code)`, placeholder: '#RRGGBB' });
  const msg = h('span', { class: 'slider-msg', role: 'status', hidden: true }, 'Enter a HEX colour such as #1A2B3C.');
  const wrap = h('span', { class: 'colorpair colorpair-inline' }); c.replaceWith(wrap); wrap.append(h('span', { class: 'colorpair-line' }, c, hex), msg);
  if (!c.getAttribute('aria-label')) c.setAttribute('aria-label', `${label} (colour picker)`);
  Object.defineProperty(c, 'value', { configurable: true, get() { return nativeValue.get.call(this); }, set(v) { nativeValue.set.call(this, v); hex.value = String(nativeValue.get.call(this)).toUpperCase(); hex.removeAttribute('aria-invalid'); msg.hidden = true; } });
  c.addEventListener('input', () => { hex.value = c.value.toUpperCase(); hex.removeAttribute('aria-invalid'); msg.hidden = true; });
  hex.addEventListener('input', () => { const v = hexNorm(hex.value); if (!v) { hex.setAttribute('aria-invalid', 'true'); msg.hidden = false; return; } hex.removeAttribute('aria-invalid'); msg.hidden = true; if (v !== c.value) { nativeValue.set.call(c, v); c.dispatchEvent(new Event('input', { bubbles: true })); c.dispatchEvent(new Event('change', { bubbles: true })); } });
  hex.addEventListener('change', () => { hex.value = c.value.toUpperCase(); hex.removeAttribute('aria-invalid'); msg.hidden = true; });
}
export function enhanceRanges(root) {
  const all = (n) => { n.querySelectorAll?.('input[type=range]:not([data-enhanced])').forEach(enhanceRange); n.querySelectorAll?.('input[type=color]:not([data-enhanced])').forEach(enhanceColor); };
  all(root);
  const mo = new MutationObserver((muts) => { for (const m of muts) for (const n of m.addedNodes) { if (n.nodeType !== 1) continue; if (n.matches?.('input[type=range]')) enhanceRange(n); else if (n.matches?.('input[type=color]')) enhanceColor(n); all(n); } });
  mo.observe(root, { childList: true, subtree: true }); return mo;
}
