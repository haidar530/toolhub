import { h, button, copyButton } from '../ui.js';
import { createStopwatch, formatClock } from '../../engines/utility/clock.js';
export default (root) => {
  const sw = createStopwatch(); let raf = 0; const display = h('div', { class: 'big-result', style: { fontSize: 'clamp(3rem,12vw,6rem)', textAlign: 'center', fontVariantNumeric: 'tabular-nums' }, role: 'timer', 'aria-live': 'off' }, '00:00.00'); const laps = h('ol', { reversed: true, 'aria-label': 'Laps' });
  const startBtn = button('Start', toggle, 'btn-primary'); const lapBtn = button('Lap', lap); lapBtn.disabled = true;
  const paint = () => { display.textContent = formatClock(sw.elapsed(), { hundredths: true }); }; const loop = () => { paint(); if (sw.running) raf = requestAnimationFrame(loop); };
  function toggle() { if (sw.running) { sw.pause(); cancelAnimationFrame(raf); startBtn.textContent = 'Resume'; lapBtn.disabled = true; paint(); } else { sw.start(); startBtn.textContent = 'Pause'; lapBtn.disabled = false; loop(); } }
  function lap() { const l = sw.lap(); laps.prepend(h('li', {}, `Lap ${l.n}: ${formatClock(l.split, { hundredths: true })} (total ${formatClock(l.total, { hundredths: true })})`)); }
  function reset() { sw.reset(); cancelAnimationFrame(raf); laps.replaceChildren(); startBtn.textContent = 'Start'; lapBtn.disabled = true; paint(); }
  root.append(display, h('div', { class: 'actions', style: { justifyContent: 'center', margin: '1rem 0' } }, startBtn, lapBtn, button('Reset', reset), copyButton(() => [...laps.children].reverse().map((l) => l.textContent).join('\n') || display.textContent, 'Copy laps')), laps, h('p', { class: 'hint' }, 'Time is calculated from a high-resolution clock rather than by counting ticks, which avoids drift. The stopwatch only runs while this page is open.'));
};
