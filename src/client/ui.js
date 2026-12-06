// Tiny DOM helper library for tool UIs. Never uses innerHTML with dynamic data.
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
export function download(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = h('a', { href: url, download: filename, style: { display: 'none' } });
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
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
  const zone = h('div', { class: 'dropzone', role: 'button', tabIndex: 0, 'aria-label': title }, h('strong', {}, title), h('p', {}, hint));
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
export const baseName = (name) => name.replace(/\.[^.]+$/, '').replace(/[^\w\-. ]+/g, '_') || 'file';
export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
export function seg(options, value, onChange, label) {
  const root = h('div', { class: 'seg', role: 'group', 'aria-label': label });
  let cur = value;
  const btns = options.map(([v, l]) => h('button', { type: 'button', 'aria-pressed': String(v === cur), onclick: () => { cur = v; btns.forEach((b, i) => b.setAttribute('aria-pressed', String(options[i][0] === v))); onChange(v); } }, l));
  root.append(...btns); root.get = () => cur;
  return root;
}
