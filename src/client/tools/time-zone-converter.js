import { h, field, selectEl, button, statusBox } from '../ui.js';
import { zonedToUtc, formatInZone, zoneList, offsetLabel } from '../../engines/utility/timezone.js';
export default (root) => {
  const zones = zoneList(); const local = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
  const opt = (sel, v) => { sel.replaceChildren(...zones.map((z) => h('option', { value: z }, z.replace(/_/g, ' ')))); sel.value = zones.includes(v) ? v : 'UTC'; };
  const from = h('select', {}), date = h('input', { type: 'date' }), time = h('input', { type: 'time', value: '09:00' }); const now = new Date(); date.value = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`; opt(from, local);
  const targets = []; const list = h('div', { class: 'grid', style: { marginTop: '1rem' } }); const msg = statusBox(); const h12 = h('input', { type: 'checkbox' });
  function addTarget(z) { const s = h('select', { 'aria-label': 'Target time zone' }); opt(s, z); s.addEventListener('input', run); targets.push(s); run(); }
  function run() {
    msg.clear(); list.replaceChildren(); if (!date.value || !time.value) return; const [y, m, d] = date.value.split('-').map(Number), [hh, mm] = time.value.split(':').map(Number);
    const r = zonedToUtc(y, m, d, hh, mm, from.value); if (r.invalid) msg.set('warn', 'That local time does not exist in the source zone (it falls in a daylight-saving gap), so the nearest valid time is used.'); else if (r.ambiguous) msg.set('warn', 'That local time happens twice in the source zone (daylight-saving change). The earlier occurrence is used.');
    list.append(h('div', { class: 'card', style: { padding: '.75rem 1rem' } }, h('div', { class: 'hint' }, `${from.value} (${offsetLabel(r.utc, from.value)})`), h('b', {}, formatInZone(r.utc, from.value, { hour12: h12.checked }))));
    targets.forEach((s) => list.append(h('div', { class: 'card', style: { padding: '.75rem 1rem', display: 'flex', justifyContent: 'space-between', gap: '1rem', alignItems: 'center' } }, h('div', {}, s, h('div', { class: 'hint' }, offsetLabel(r.utc, s.value)), h('b', {}, formatInZone(r.utc, s.value, { hour12: h12.checked }))), button('Remove', () => { targets.splice(targets.indexOf(s), 1); run(); }, 'btn-secondary btn-sm'))));
  }
  [from, date, time, h12].forEach((e) => e.addEventListener('input', run));
  root.append(h('div', { class: 'row', style: { alignItems: 'end' } }, field('From time zone', from), field('Date', date), field('Time', time)), h('label', { class: 'check' }, h12, 'Use 12-hour clock'), h('div', { class: 'actions' }, button('Add a time zone', () => addTarget('UTC'), 'btn-primary'), button('Now', () => { const n = new Date(); date.value = `${n.getFullYear()}-${String(n.getMonth() + 1).padStart(2, '0')}-${String(n.getDate()).padStart(2, '0')}`; time.value = `${String(n.getHours()).padStart(2, '0')}:${String(n.getMinutes()).padStart(2, '0')}`; opt(from, local); run(); })), msg, list, h('p', { class: 'hint' }, 'Conversions use the time-zone database built into your browser, including daylight saving rules. Very old or far-future dates may follow different rules than the ones actually adopted.'));
  ['America/New_York', 'Europe/London', 'Asia/Tokyo'].forEach(addTarget);
};
