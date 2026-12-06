import { randomInt, shuffle } from './random.js';
export const SETS = { lower: 'abcdefghijklmnopqrstuvwxyz', upper: 'ABCDEFGHIJKLMNOPQRSTUVWXYZ', digits: '0123456789', symbols: '!@#$%^&*()-_=+[]{};:,.?/' };
const AMBIGUOUS = /[O0oIl1|]/g;
export function generatePassword({ length = 16, lower = true, upper = true, digits = true, symbols = true, excludeAmbiguous = false } = {}) {
  if (!Number.isInteger(length) || length < 4 || length > 128) throw new Error('Length must be between 4 and 128');
  const pools = Object.entries({ lower, upper, digits, symbols }).filter(([, on]) => on).map(([k]) => (excludeAmbiguous ? SETS[k].replace(AMBIGUOUS, '') : SETS[k]));
  if (!pools.length) throw new Error('Select at least one character type');
  if (length < pools.length) throw new Error('Length must be at least the number of selected types');
  const all = pools.join(''); const chars = pools.map((p) => p[randomInt(0, p.length - 1)]);
  while (chars.length < length) chars.push(all[randomInt(0, all.length - 1)]);
  return shuffle(chars).join('');
}
export function entropyBits(length, poolSize) { return Math.round(length * Math.log2(poolSize) * 10) / 10; }
export function poolSize(o) { return Object.entries({ lower: o.lower, upper: o.upper, digits: o.digits, symbols: o.symbols }).filter(([, on]) => on).reduce((n, [k]) => n + (o.excludeAmbiguous ? SETS[k].replace(AMBIGUOUS, '') : SETS[k]).length, 0); }
export const strengthLabel = (bits) => (bits < 40 ? 'Weak' : bits < 60 ? 'Fair' : bits < 80 ? 'Strong' : 'Very strong');
