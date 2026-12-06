import { h, button, copyButton, stat, download } from '../ui.js';
import { stats, words } from '../../engines/text-processing/counts.js';
export default (root) => {
  const ta = h('textarea', { id: 'wc-in', style: { minHeight: '220px' }, placeholder: 'Type or paste your text here…', 'aria-label': 'Text to count' });
  const grid = h('div', { class: 'stats', 'aria-live': 'polite' }); const top = h('div');
  function update() {
    const s = stats(ta.value);
    grid.replaceChildren(stat('Words', s.words.toLocaleString()), stat('Characters', s.characters.toLocaleString()), stat('Characters (no spaces)', s.charactersNoSpaces.toLocaleString()), stat('Sentences', s.sentences), stat('Paragraphs', s.paragraphs), stat('Lines', s.lines), stat('Unique words', s.uniqueWords), stat('Avg. word length', s.avgWordLength.toFixed(1)));
    const f = new Map(); for (const w of words(ta.value)) { const k = w.toLowerCase(); f.set(k, (f.get(k) || 0) + 1); }
    const rows = [...f].filter(([k]) => k.length > 2).sort((a, b) => b[1] - a[1]).slice(0, 8);
    top.replaceChildren(rows.length ? h('p', { class: 'hint' }, 'Most frequent words: ' + rows.map(([k, n]) => `${k} (${n})`).join(', ')) : '');
  }
  ta.addEventListener('input', update);
  root.append(ta, h('div', { class: 'actions' }, button('Clear', () => { ta.value = ''; update(); ta.focus(); }), copyButton(() => ta.value, 'Copy text'), button('Download .txt', () => download(new Blob([ta.value], { type: 'text/plain;charset=utf-8' }), 'text.txt'))), grid, top);
  update();
};
