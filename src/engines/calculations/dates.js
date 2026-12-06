// Date arithmetic on calendar dates (UTC-based to avoid DST problems).
export const parseISODate = (s) => { const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s || ''); if (!m) throw new Error('Enter a valid date'); const d = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3])); if (d.getUTCMonth() !== +m[2] - 1) throw new Error('That date does not exist'); return d; };
export const daysInMonth = (y, m) => new Date(Date.UTC(y, m + 1, 0)).getUTCDate();
export const isLeap = (y) => (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0;
const addMonths = (a, n) => { const y = a.getUTCFullYear(), m = a.getUTCMonth() + n; const ty = y + Math.floor(m / 12), tm = ((m % 12) + 12) % 12; return new Date(Date.UTC(ty, tm, Math.min(a.getUTCDate(), daysInMonth(ty, tm)))); };
/** Calendar difference a -> b (a <= b) as years, months, days (month-end clamped, like most age calculators). */
export function ymd(a, b) {
  if (a > b) throw new Error('Start date must not be after end date');
  let months = (b.getUTCFullYear() - a.getUTCFullYear()) * 12 + (b.getUTCMonth() - a.getUTCMonth());
  if (addMonths(a, months) > b) months--;
  const anchor = addMonths(a, months);
  return { years: Math.floor(months / 12), months: months % 12, days: Math.round((b - anchor) / 86400000) };
}
export const totalDays = (a, b) => Math.round((b - a) / 86400000);
export function age(birth, today) {
  if (birth > today) throw new Error('Birth date is in the future');
  const diff = ymd(birth, today); const days = totalDays(birth, today);
  let next = new Date(Date.UTC(today.getUTCFullYear(), birth.getUTCMonth(), birth.getUTCDate()));
  if (birth.getUTCMonth() === 1 && birth.getUTCDate() === 29 && !isLeap(next.getUTCFullYear())) next = new Date(Date.UTC(next.getUTCFullYear(), 1, 28));
  if (next <= today) { const y = today.getUTCFullYear() + 1; next = new Date(Date.UTC(y, birth.getUTCMonth(), birth.getUTCDate())); if (birth.getUTCMonth() === 1 && birth.getUTCDate() === 29 && !isLeap(y)) next = new Date(Date.UTC(y, 1, 28)); }
  return { ...diff, totalDays: days, totalMonths: diff.years * 12 + diff.months, totalWeeks: Math.floor(days / 7), daysUntilBirthday: totalDays(today, next) };
}
export function dateDiff(a, b, { includeEnd = false } = {}) {
  let swapped = false; if (a > b) { [a, b] = [b, a]; swapped = true; }
  const days = totalDays(a, b) + (includeEnd ? 1 : 0);
  return { swapped, ...ymd(a, b), totalDays: days, weeks: Math.floor(days / 7), remDays: days % 7, businessDays: businessDays(a, b, includeEnd) };
}
export function businessDays(a, b, includeEnd = false) {
  let n = 0; const end = includeEnd ? totalDays(a, b) : totalDays(a, b) - 1;
  for (let i = 0; i <= end; i++) { const dow = new Date(a.getTime() + i * 86400000).getUTCDay(); if (dow !== 0 && dow !== 6) n++; }
  return n;
}
