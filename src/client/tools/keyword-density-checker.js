import { h, button, field, selectEl, stat, copyButton, download } from '../ui.js';
import { keywordDensity } from '../../engines/seo/seo.js';
export default (root) => {
  const ta = h('textarea', { style: { minHeight: '220px' }, 'aria-label': 'Text to analyze', placeholder: 'Paste your page copy here…' }); const n = selectEl([['1', 'Single words'], ['2', '2-word phrases'], ['3', '3-word phrases']], '1'); const stop = h('input', { type: 'checkbox', checked: true }); const out = h('div'); const top = h('div', { class: 'stats' });
  function run() {
    const r = keywordDensity(ta.value, { n: Number(n.value), ignoreStopWords: stop.checked }); top.replaceChildren(stat('Total words', r.total.toLocaleString()), stat('Distinct terms', r.rows.length.toLocaleString()));
    out.replaceChildren(r.rows.length ? h('div', { class: 'table-wrap', role: 'region', tabIndex: 0, 'aria-label': 'Keyword table' }, h('table', { class: 'data' }, h('thead', {}, h('tr', {}, ['Keyword', 'Count', 'Density'].map((x) => h('th', { scope: 'col' }, x)))), h('tbody', {}, r.rows.slice(0, 25).map((x) => h('tr', {}, h('td', {}, x.keyword), h('td', {}, x.count), h('td', {}, x.density.toFixed(2) + '%')))))) : h('p', { class: 'hint' }, ta.value.trim() ? 'No terms found with these settings.' : 'Paste text to see results.'));
    last = r;
  }
  let last = { rows: [] };
  [ta, n, stop].forEach((e) => e.addEventListener('input', run));
  root.append(ta, h('div', { class: 'row', style: { marginTop: '1rem' } }, field('Analyze', n), h('label', { class: 'check', style: { alignSelf: 'end' } }, stop, 'Ignore common stop words (the, and, of…)')), h('div', { class: 'actions' }, button('Download CSV', () => { const csv = 'keyword,count,density_percent\n' + last.rows.map((x) => `"${x.keyword.replace(/"/g, '""')}",${x.count},${x.density.toFixed(2)}`).join('\n'); download(new Blob([csv], { type: 'text/csv' }), 'keyword-density.csv'); }), button('Clear', () => { ta.value = ''; run(); })), top, out, h('p', { class: 'hint' }, 'Density = occurrences ÷ total words × 100. Total words includes stop words. There is no “ideal” density; write naturally for readers.'));
  run();
};
