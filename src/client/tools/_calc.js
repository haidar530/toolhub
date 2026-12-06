// Reusable form -> result calculator UI. compute(values) returns { big, rows, note, table } or throws Error(message).
import { h, field, button, statusBox, copyButton } from '../ui.js';
export const todayISO = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
export const fmt = (x, d = 2) => (Number.isFinite(x) ? x.toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d }) : '–');

export function calcTool(root, { fields, compute, live = true, calcLabel = 'Calculate' }) {
  const ctl = {}; const wrappers = {};
  const form = h('form', { novalidate: true, onsubmit: (e) => { e.preventDefault(); run(); } });
  const grid = h('div', { class: 'row' });
  for (const f of fields) {
    let c;
    if (f.type === 'select') { c = h('select', {}, f.options.map(([v, l]) => h('option', { value: v }, l))); c.value = f.value; }
    else if (f.type === 'checkbox') { c = h('input', { type: 'checkbox', checked: !!f.value }); }
    else if (f.type === 'textarea') { c = h('textarea', { value: f.value ?? '', placeholder: f.placeholder }); }
    else c = h('input', { type: f.type || 'number', value: f.value ?? '', min: f.min, max: f.max, step: f.step ?? 'any', inputmode: f.type === 'text' ? undefined : 'decimal', placeholder: f.placeholder, autocomplete: 'off' });
    ctl[f.id] = c; c.addEventListener(f.type === 'select' || f.type === 'checkbox' ? 'change' : 'input', () => { if (f.type === 'select' || f.type === 'checkbox') refreshVisibility(); if (live) run(); });
    const w = f.type === 'checkbox' ? h('div', { class: 'field' }, h('label', { class: 'check' }, c, f.label), f.hint ? h('span', { class: 'hint' }, f.hint) : null) : field(f.unit ? `${f.label} (${f.unit})` : f.label, c, f.hint);
    wrappers[f.id] = w; grid.append(w);
  }
  const values = () => Object.fromEntries(fields.map((f) => [f.id, f.type === 'checkbox' ? ctl[f.id].checked : f.type === 'select' || f.type === 'text' || f.type === 'date' || f.type === 'textarea' ? ctl[f.id].value : ctl[f.id].value === '' ? NaN : Number(ctl[f.id].value)]));
  const refreshVisibility = () => { const v = values(); for (const f of fields) { if (f.show) wrappers[f.id].hidden = !f.show(v); if (f.labelFn) { const l = wrappers[f.id].querySelector('label'); if (l) l.textContent = f.labelFn(v); } } };
  const msg = statusBox(); const out = h('div', { 'aria-live': 'polite' }); let last = '';
  function run() {
    out.replaceChildren(); msg.clear(); last = '';
    try {
      const v = values();
      for (const f of fields) if ((f.type === 'number' || f.type === undefined) && (f.show ? f.show(v) : true) && f.required !== false && Number.isNaN(v[f.id]) && f.optional !== true) throw new Error(`Enter a number for “${f.label}”.`);
      const r = compute(v); if (!r) return;
      const lines = [];
      if (r.big) { out.append(h('div', { class: 'stat' }, h('span', {}, r.big.label), h('div', { class: 'big-result' }, r.big.value))); lines.push(`${r.big.label}: ${r.big.value}`); }
      if (r.rows?.length) { out.append(h('div', { class: 'stats' }, r.rows.map(([l, val]) => h('div', { class: 'stat' }, h('b', {}, val), h('span', {}, l))))); r.rows.forEach(([l, val]) => lines.push(`${l}: ${val}`)); }
      if (r.table) out.append(h('div', { class: 'table-wrap', tabIndex: 0, role: 'region', 'aria-label': r.table.caption || 'Table' }, h('table', { class: 'data' }, h('thead', {}, h('tr', {}, r.table.head.map((x) => h('th', { scope: 'col' }, x)))), h('tbody', {}, r.table.rows.map((row) => h('tr', {}, row.map((c) => h('td', {}, c))))))));
      if (r.note) out.append(h('p', { class: 'hint', style: { marginTop: '.5rem' } }, r.note));
      last = lines.join('\n');
    } catch (e) { msg.set('err', e.message); }
  }
  const reset = () => { for (const f of fields) { if (f.type === 'checkbox') ctl[f.id].checked = !!f.value; else ctl[f.id].value = f.value ?? ''; } refreshVisibility(); out.replaceChildren(); msg.clear(); last = ''; if (live) run(); };
  form.append(grid, h('div', { class: 'actions' }, h('button', { type: 'submit', class: 'btn btn-primary' }, calcLabel), button('Reset', reset), copyButton(() => last, 'Copy result')));
  root.append(form, h('div', { style: { marginTop: '1rem' } }, msg, out));
  refreshVisibility(); if (live) run();
  return { run, reset, ctl };
}
