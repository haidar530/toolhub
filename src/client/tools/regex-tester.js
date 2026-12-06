import { h, button, field, statusBox, stat } from '../ui.js';
import { validFlags, MAX_TEXT } from '../../engines/developer/regex.js';
// Patterns run inside a Web Worker that is terminated after a time limit, so catastrophic backtracking cannot freeze the page.
const TIMEOUT = 1500;
export default (root) => {
  const pat = h('input', { type: 'text', class: 'mono', value: '(\\w+)@(\\w+)\\.com', spellcheck: false, 'aria-label': 'Regular expression', autocomplete: 'off' });
  const flags = h('input', { type: 'text', class: 'mono', value: 'g', maxLength: 8, 'aria-label': 'Flags', style: { maxWidth: '120px' } });
  const text = h('textarea', { class: 'mono', style: { minHeight: '160px' }, spellcheck: false, 'aria-label': 'Test text', value: 'Contact: alice@example.com, bob@test.com' });
  const msg = statusBox(); const hl = h('pre', { class: 'result-box', 'aria-label': 'Highlighted matches' }); const list = h('div'); const summary = h('div', { class: 'stats' });
  let worker = null, timer = null, seq = 0;
  function run() {
    msg.clear(); clearTimeout(timer); worker?.terminate(); worker = null;
    if (!pat.value) { hl.textContent = text.value; list.replaceChildren(); summary.replaceChildren(); return; }
    if (!validFlags(flags.value)) { msg.set('err', 'Flags may only contain d, g, i, m, s, u, v, y, each at most once.'); return; }
    if (text.value.length > MAX_TEXT) { msg.set('err', `Test text is too long (max ${MAX_TEXT.toLocaleString()} characters).`); return; }
    const my = ++seq; worker = new Worker('/assets/regex.worker.js');
    worker.onmessage = (e) => { if (my !== seq) return; clearTimeout(timer); render(e.data); worker.terminate(); worker = null; };
    worker.onerror = () => { msg.set('err', 'The pattern could not be evaluated.'); };
    timer = setTimeout(() => { worker?.terminate(); worker = null; msg.set('err', `The pattern took longer than ${TIMEOUT / 1000} seconds and was stopped. It may contain nested repetition that causes catastrophic backtracking. Try simplifying it.`); }, TIMEOUT);
    worker.postMessage({ pattern: pat.value, flags: flags.value, text: text.value });
  }
  function render(r) {
    if (r.error) { msg.set('err', r.error); hl.textContent = text.value; list.replaceChildren(); summary.replaceChildren(); return; }
    summary.replaceChildren(stat('Matches', r.matches.length + (r.truncated ? '+' : '')));
    if (r.truncated) msg.set('warn', 'Showing the first 1,000 matches only.');
    hl.replaceChildren(); let pos = 0; const t = text.value;
    for (const m of r.matches) { if (m.index < pos) continue; hl.append(t.slice(pos, m.index)); if (m.text) hl.append(h('mark', { style: { background: 'var(--warning-soft)', color: 'inherit', outline: '1px solid var(--warning)' } }, m.text)); pos = m.index + m.text.length; }
    hl.append(t.slice(pos));
    list.replaceChildren(r.matches.length ? h('div', { class: 'table-wrap' }, h('table', { class: 'data' }, h('thead', {}, h('tr', {}, ['#', 'Index', 'Match', 'Groups'].map((x) => h('th', { scope: 'col' }, x)))), h('tbody', {}, r.matches.slice(0, 100).map((m, i) => h('tr', {}, h('td', {}, i + 1), h('td', {}, m.index), h('td', {}, h('code', {}, JSON.stringify(m.text))), h('td', {}, m.groups.length ? m.groups.map((g, k) => `$${k + 1}=${JSON.stringify(g ?? null)}`).join('  ') : '–')))))) : h('p', { class: 'hint' }, 'No matches.'));
  }
  [pat, flags, text].forEach((e) => e.addEventListener('input', run));
  root.append(h('div', { class: 'row' }, field('Pattern', pat, 'JavaScript regular expression syntax, without surrounding slashes.'), field('Flags', flags, 'g global, i ignore case, m multiline, s dotAll, u unicode, y sticky')), field('Test text', text), msg, h('h2', { style: { fontSize: '1.05rem' } }, 'Highlighted result'), hl, summary, list);
  run();
};
