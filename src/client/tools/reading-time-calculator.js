import { h, button, field, selectEl, stat } from '../ui.js';
import { words, } from '../../engines/text-processing/counts.js';
import { readingTime, formatDuration } from '../../engines/text-processing/counts.js';
export default (root) => {
  const ta = h('textarea', { style: { minHeight: '200px' }, 'aria-label': 'Text', placeholder: 'Paste the text you want to time…' });
  const mode = selectEl([['238', 'Silent reading (about 238 words per minute)'], ['150', 'Speaking aloud (about 150 words per minute)'], ['100', 'Slow / careful reading (100 words per minute)'], ['custom', 'Custom speed…']], '238');
  const wpm = h('input', { type: 'number', min: 20, max: 1000, value: 200, hidden: true, 'aria-label': 'Words per minute' }); const out = h('div', { class: 'stats', 'aria-live': 'polite' });
  function run() { wpm.hidden = mode.value !== 'custom'; const n = words(ta.value).length; const speed = mode.value === 'custom' ? Math.max(20, Number(wpm.value) || 200) : Number(mode.value); const t = readingTime(n, speed); out.replaceChildren(stat('Estimated time', n ? formatDuration(t.seconds) : '0 sec'), stat('Words', n.toLocaleString()), stat('Speed used', `${speed} wpm`)); }
  [ta, mode, wpm].forEach((e) => e.addEventListener('input', run));
  root.append(field('Reading speed', mode, 'Averages vary by person and text difficulty; these are typical figures for adult readers.'), wpm, ta, h('div', { class: 'actions' }, button('Clear', () => { ta.value = ''; run(); })), out); run();
};
