import { h, button, selectEl, field, stat } from '../ui.js';
import { PASSAGES, score, prepareCustomText } from '../../engines/utility/typing.js';
import { randomInt } from '../../engines/utility/random.js';
export default (root) => {
  let target = PASSAGES[0], startT = 0, timerId = 0, limit = 60, done = false;
  const dur = selectEl([['30', '30 seconds'], ['60', '1 minute'], ['120', '2 minutes']], '60'); const text = h('div', { class: 'result-box', style: { fontSize: '1.2rem', lineHeight: 1.8, fontFamily: 'var(--mono)', userSelect: 'none' }, 'aria-label': 'Text to type' }); const input = h('textarea', { 'aria-label': 'Type the text above here', placeholder: 'Start typing to begin the test…', spellcheck: false, autocomplete: 'off', autocapitalize: 'off', style: { minHeight: '110px' } }); const live = h('div', { class: 'stats', 'aria-live': 'off' }); const result = h('div', { 'aria-live': 'polite' });
  const srcSel = selectEl([['builtin', 'Built-in passages'], ['custom', 'My own text']], 'builtin'), custom = h('textarea', { rows: 4, 'aria-label': 'Your own text to type', placeholder: 'Paste or type the text you want to practise (10–3000 characters)…' }), cmsg = h('p', { class: 'hint', role: 'status' }), customBox = h('div', { hidden: true }, field('Your text', custom), h('div', { class: 'actions' }, button('Use this text', () => setPassage(), 'btn-primary')), cmsg);
  function setPassage() {
    if (srcSel.value === 'custom') { try { target = prepareCustomText(custom.value); cmsg.textContent = `${target.length.toLocaleString('en-US')} characters ready. Quotes and dashes are converted to plain keyboard characters and line breaks become spaces.`; } catch (e) { cmsg.textContent = e.message; return; } }
    else target = PASSAGES[randomInt(0, PASSAGES.length - 1)];
    reset();
  }
  srcSel.addEventListener('change', () => { customBox.hidden = srcSel.value !== 'custom'; if (srcSel.value === 'builtin') setPassage(); });
  function paint() { const typed = input.value; text.replaceChildren(...[...target].map((ch, i) => { const s = h('span', {}, ch); if (i < typed.length) s.style.cssText = typed[i] === ch ? 'color:var(--success)' : 'background:var(--error-soft);color:var(--error);text-decoration:underline'; else if (i === typed.length) s.style.cssText = 'background:var(--primary-soft);border-bottom:2px solid var(--primary)'; return s; })); }
  function elapsed() { return (performance.now() - startT) / 1000; }
  function tick() { const e = Math.min(limit, elapsed()); const s = score(target, input.value, Math.max(e, 0.001)); live.replaceChildren(stat('Time left', `${Math.max(0, Math.ceil(limit - e))} s`), stat('WPM', Math.round(s.netWpm)), stat('Accuracy', s.accuracy.toFixed(0) + '%')); if (e >= limit) finish(); }
  function finish() { if (done) return; done = true; clearInterval(timerId); input.disabled = true; const e = Math.min(limit, elapsed()); const s = score(target, input.value, e); result.replaceChildren(h('div', { class: 'status ok' }, h('span', {}, h('strong', {}, 'Result: '), `${Math.round(s.netWpm)} WPM (net), ${s.accuracy.toFixed(1)}% accuracy`)), h('div', { class: 'stats' }, stat('Net WPM', s.netWpm.toFixed(1)), stat('Gross WPM', s.grossWpm.toFixed(1)), stat('Accuracy', s.accuracy.toFixed(1) + '%'), stat('Correct characters', s.correct), stat('Errors', s.errors), stat('Time', e.toFixed(1) + ' s')), h('p', { class: 'hint' }, 'WPM counts every 5 characters as one word. Net WPM only counts correctly typed characters.')); }
  function reset() { clearInterval(timerId); done = false; startT = 0; limit = Number(dur.value); input.value = ''; input.disabled = false; result.replaceChildren(); live.replaceChildren(stat('Time left', `${limit} s`), stat('WPM', 0), stat('Accuracy', '100%')); paint(); }
  input.addEventListener('input', () => { if (done) return; if (!startT) { startT = performance.now(); timerId = setInterval(tick, 200); } paint(); tick(); if (input.value.length >= target.length) finish(); });
  input.addEventListener('paste', (e) => e.preventDefault());
  dur.addEventListener('change', reset);
  root.append(h('div', { class: 'row', style: { alignItems: 'end' } }, field('Text', srcSel), field('Test length', dur), h('div', { class: 'actions' }, button('New text', setPassage), button('Restart', () => { reset(); input.focus(); }, 'btn-primary'))), customBox, live, text, input, result);
  reset();
};
