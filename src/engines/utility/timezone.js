// Time zone conversion using Intl only (handles DST via the IANA database in the browser).
export function offsetMinutes(utcMs, tz) {
  const dtf = new Intl.DateTimeFormat('en-US', { timeZone: tz, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit' });
  const p = Object.fromEntries(dtf.formatToParts(new Date(utcMs)).map((x) => [x.type, x.value]));
  const asUtc = Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour, +p.minute, +p.second);
  return Math.round((asUtc - Math.floor(utcMs / 1000) * 1000) / 60000);
}
/** Convert wall-clock time in `tz` to a UTC timestamp. Returns {utc, ambiguous, invalid}. */
export function zonedToUtc(y, mo, d, h, mi, tz) {
  const guess = Date.UTC(y, mo - 1, d, h, mi);
  const cands = new Set([guess - offsetMinutes(guess, tz) * 60000]);
  // Check neighbouring offsets so DST gaps/overlaps are detected.
  for (const delta of [-86400000, 86400000]) { const o = offsetMinutes(guess + delta, tz); cands.add(guess - o * 60000); }
  const valid = [...cands].filter((u) => { const o = offsetMinutes(u, tz); return u + o * 60000 === guess; }).sort((a, b) => a - b);
  if (!valid.length) { const o = offsetMinutes(guess, tz); return { utc: guess - o * 60000, invalid: true, ambiguous: false }; }
  return { utc: valid[0], invalid: false, ambiguous: valid.length > 1 };
}
export function formatInZone(utc, tz, opts = {}) {
  return new Intl.DateTimeFormat('en-US', { timeZone: tz, weekday: 'short', year: 'numeric', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit', hour12: opts.hour12 ?? false, timeZoneName: 'short' }).format(new Date(utc));
}
export const zoneList = () => (Intl.supportedValuesOf ? Intl.supportedValuesOf('timeZone') : ['UTC']).concat(['UTC']).filter((v, i, a) => a.indexOf(v) === i);
export const offsetLabel = (utc, tz) => { const m = offsetMinutes(utc, tz); const s = m < 0 ? '-' : '+'; const a = Math.abs(m); return `UTC${s}${String(Math.floor(a / 60)).padStart(2, '0')}:${String(a % 60).padStart(2, '0')}`; };
