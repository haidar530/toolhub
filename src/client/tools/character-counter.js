import { h, button, copyButton, stat, selectEl, field } from '../ui.js';
import { stats } from '../../engines/text-processing/counts.js';
export default (root) => {
  const ta = h('textarea', { style: { minHeight: '200px' }, 'aria-label': 'Text to count', placeholder: 'Type or paste your text here…' });
  const presets = [['', 'No limit'], ['280', 'Post on X (280)'], ['160', 'Meta description (~160)'], ['60', 'Title tag (~60)'], ['160s', 'SMS segment (160)'], ['2200', 'Instagram caption (2,200)'], ['custom', 'Custom…']];
  const sel = selectEl(presets, ''); const custom = h('input', { type: 'number', min: 1, value: 500, hidden: true, 'aria-label': 'Custom limit' });
  const grid = h('div', { class: 'stats', 'aria-live': 'polite' }); const bar = h('div', { class: 'progress', hidden: true }, h('div')); const note = h('p', { class: 'hint' });
  const limit = () => (sel.value === '' ? 0 : sel.value === 'custom' ? Number(custom.value) || 0 : parseInt(sel.value, 10));
  function update() {
    const s = stats(ta.value); custom.hidden = sel.value !== 'custom';
    grid.replaceChildren(stat('Characters', s.characters.toLocaleString()), stat('Without spaces', s.charactersNoSpaces.toLocaleString()), stat('Words', s.words.toLocaleString()), stat('Bytes (UTF-8)', s.bytes.toLocaleString()));
    const L = limit(); bar.hidden = !L;
    if (L) { bar.firstChild.style.width = Math.min(100, (s.characters / L) * 100) + '%'; bar.firstChild.style.background = s.characters > L ? 'var(--error)' : ''; note.textContent = s.characters > L ? `Over the limit by ${s.characters - L} characters.` : `${L - s.characters} characters remaining.`; } else note.textContent = '';
  }
  [ta, sel, custom].forEach((e) => e.addEventListener('input', update));
  root.append(field('Character limit (optional)', sel, 'Platform limits change; check the platform’s current rules.'), custom, ta, bar, note, h('div', { class: 'actions' }, button('Clear', () => { ta.value = ''; update(); }), copyButton(() => ta.value, 'Copy text')), grid);
  update();
};
