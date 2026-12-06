// Drift-free elapsed time using a monotonic clock.
export function createStopwatch(now = () => performance.now()) {
  let start = 0, acc = 0, running = false; const laps = [];
  return {
    start() { if (!running) { start = now(); running = true; } }, pause() { if (running) { acc += now() - start; running = false; } },
    reset() { start = 0; acc = 0; running = false; laps.length = 0; }, get running() { return running; },
    elapsed() { return acc + (running ? now() - start : 0); },
    lap() { const e = this.elapsed(); const prev = laps.length ? laps[laps.length - 1].total : 0; const l = { n: laps.length + 1, total: e, split: e - prev }; laps.push(l); return l; }, laps,
  };
}
export function createCountdown(durationMs, now = () => performance.now()) {
  const sw = createStopwatch(now);
  return { start: () => sw.start(), pause: () => sw.pause(), reset: () => sw.reset(), get running() { return sw.running; }, remaining: () => Math.max(0, durationMs - sw.elapsed()), done: () => sw.elapsed() >= durationMs, setDuration(ms) { durationMs = ms; }, get duration() { return durationMs; } };
}
export function formatClock(ms, { hundredths = false } = {}) {
  ms = Math.max(0, Math.floor(ms)); const h = Math.floor(ms / 3600000), m = Math.floor((ms % 3600000) / 60000), s = Math.floor((ms % 60000) / 1000);
  const base = `${h ? String(h).padStart(2, '0') + ':' : ''}${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  return hundredths ? `${base}.${String(Math.floor((ms % 1000) / 10)).padStart(2, '0')}` : base;
}
