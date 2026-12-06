// Percentages, discounts, fractions, GPA, area.
export const pctOf = (p, x) => (p * x) / 100;
export const whatPct = (x, y) => { if (y === 0) throw new Error('The second number cannot be 0'); return (x / y) * 100; };
export const pctChange = (from, to) => { if (from === 0) throw new Error('The starting value cannot be 0'); return ((to - from) / Math.abs(from)) * 100; };
export const increaseBy = (x, p) => x * (1 + p / 100);
export const decreaseBy = (x, p) => x * (1 - p / 100);
export function discount({ price, pct, pct2 = 0, taxPct = 0 }) {
  if (!(price >= 0)) throw new Error('Price cannot be negative');
  if (pct < 0 || pct > 100 || pct2 < 0 || pct2 > 100) throw new Error('Discount must be between 0% and 100%');
  const afterFirst = price * (1 - pct / 100), afterAll = afterFirst * (1 - pct2 / 100);
  const tax = afterAll * (taxPct / 100);
  return { savings: price - afterAll, salePrice: afterAll, tax, total: afterAll + tax, effectivePct: price ? (1 - afterAll / price) * 100 : 0 };
}
export const gcd = (a, b) => { a = Math.abs(a); b = Math.abs(b); while (b) [a, b] = [b, a % b]; return a; };
export function parseFraction(s) {
  s = String(s).trim(); let m;
  if ((m = /^(-?\d+)\s+(\d+)\/(\d+)$/.exec(s))) { const w = +m[1], n = +m[2], d = +m[3]; if (!d) throw new Error('Denominator cannot be 0'); const sign = m[1].startsWith('-') ? -1 : 1; return norm(sign * (Math.abs(w) * d + n), d); }
  if ((m = /^(-?\d+)\/(-?\d+)$/.exec(s))) { if (+m[2] === 0) throw new Error('Denominator cannot be 0'); return norm(+m[1], +m[2]); }
  if (/^-?\d+$/.test(s)) return norm(+s, 1);
  throw new Error(`“${s}” is not a valid fraction. Use forms like 3/4, 2 1/2 or 5`);
}
const norm = (n, d) => { if (d < 0) { n = -n; d = -d; } const g = gcd(n, d) || 1; return { n: n / g, d: d / g }; };
export function fractionOp(a, op, b) {
  let r;
  if (op === '+') r = norm(a.n * b.d + b.n * a.d, a.d * b.d);
  else if (op === '-') r = norm(a.n * b.d - b.n * a.d, a.d * b.d);
  else if (op === '*') r = norm(a.n * b.n, a.d * b.d);
  else if (op === '/') { if (b.n === 0) throw new Error('Cannot divide by zero'); r = norm(a.n * b.d, a.d * b.n); }
  else throw new Error('Unknown operation');
  if (![r.n, r.d].every((x) => Number.isSafeInteger(x))) throw new Error('Numbers are too large');
  return r;
}
export function fractionText(f) { return f.d === 1 ? String(f.n) : `${f.n}/${f.d}`; }
export function mixedText(f) { if (f.d === 1 || Math.abs(f.n) < f.d) return fractionText(f); const w = Math.trunc(f.n / f.d), r = Math.abs(f.n) % f.d; return `${w} ${r}/${f.d}`; }
export const GRADES = { 'A+': 4.0, A: 4.0, 'A-': 3.7, 'B+': 3.3, B: 3.0, 'B-': 2.7, 'C+': 2.3, C: 2.0, 'C-': 1.7, 'D+': 1.3, D: 1.0, 'D-': 0.7, F: 0 };
export function gpa(courses) {
  const valid = courses.filter((c) => c.credits > 0);
  if (!valid.length) throw new Error('Add at least one course with credits greater than 0');
  if (valid.some((c) => !(c.grade in GRADES))) throw new Error('Choose a grade for each course');
  const credits = valid.reduce((s, c) => s + c.credits, 0), points = valid.reduce((s, c) => s + c.credits * GRADES[c.grade], 0);
  return { gpa: points / credits, credits, points };
}
export const LENGTH_M = { m: 1, cm: 0.01, mm: 0.001, ft: 0.3048, in: 0.0254, yd: 0.9144, km: 1000 };
export function area({ shape, dims, unit }) {
  const f = LENGTH_M[unit]; if (!f) throw new Error('Choose a unit');
  const d = dims.map((x) => { if (!(x > 0)) throw new Error('All dimensions must be greater than 0'); return x * f; });
  let m2;
  if (shape === 'rectangle') m2 = d[0] * d[1];
  else if (shape === 'square') m2 = d[0] * d[0];
  else if (shape === 'circle') m2 = Math.PI * d[0] * d[0];
  else if (shape === 'triangle') m2 = 0.5 * d[0] * d[1];
  else if (shape === 'trapezoid') m2 = 0.5 * (d[0] + d[1]) * d[2];
  else throw new Error('Unknown shape');
  return { sqm: m2, sqft: m2 / (0.3048 * 0.3048), sqyd: m2 / (0.9144 * 0.9144), sqin: m2 / (0.0254 * 0.0254), sqcm: m2 * 10000 };
}
