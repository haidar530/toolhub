const ONES = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen'];
const TENS = ['', '', 'twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety'];
const SCALES = ['', 'thousand', 'million', 'billion', 'trillion', 'quadrillion', 'quintillion'];
const ORD = { one: 'first', two: 'second', three: 'third', five: 'fifth', eight: 'eighth', nine: 'ninth', twelve: 'twelfth' };
function below1000(n) {
  const parts = [];
  if (n >= 100) { parts.push(ONES[Math.floor(n / 100)] + ' hundred'); n %= 100; }
  if (n >= 20) { const t = TENS[Math.floor(n / 10)], o = n % 10; parts.push(o ? `${t}-${ONES[o]}` : t); }
  else if (n > 0) parts.push(ONES[n]);
  return parts.join(' ');
}
export function intToWords(big) {
  let n = BigInt(big); if (n === 0n) return 'zero';
  const neg = n < 0n; if (neg) n = -n;
  if (n >= 10n ** 21n) throw new Error('Number is too large (maximum is 999 quintillion)');
  const groups = []; let i = 0;
  while (n > 0n) { const g = Number(n % 1000n); if (g) groups.unshift(below1000(g) + (SCALES[i] ? ' ' + SCALES[i] : '')); n /= 1000n; i++; }
  return (neg ? 'minus ' : '') + groups.join(' ');
}
export function ordinal(big) {
  const w = intToWords(big); const m = /^(.*?)([a-z]+)(-?)([a-z]*)$/.exec(w);
  const parts = w.split(/([ -])/); const last = parts.pop();
  const o = ORD[last] || (last.endsWith('y') ? last.slice(0, -1) + 'ieth' : last + 'th');
  return parts.join('') + o;
}
export function parseNumber(s) {
  s = String(s).trim().replace(/[,\s_]/g, '');
  if (!/^-?\d+(\.\d+)?$/.test(s)) throw new Error('Enter a number such as 1234, -56 or 3.14');
  const [i, f = ''] = s.split('.'); return { int: BigInt(i), neg: s.startsWith('-'), frac: f };
}
export function numberToWords(s) {
  const { int, neg, frac } = parseNumber(s); let out = intToWords(int);
  if (neg && int === 0n) out = 'minus zero';
  if (frac) out += ' point ' + [...frac].map((d) => ONES[+d]).join(' ');
  return out;
}
export function currencyToWords(s, { major = 'dollar', minor = 'cent' } = {}) {
  const { int, neg, frac } = parseNumber(s);
  let cents = frac ? Math.round(Number('0.' + frac) * 100) : 0; let whole = int < 0n ? -int : int;
  if (cents === 100) { cents = 0; whole += 1n; }
  const plural = (n, w) => (n === 1n ? w : w + 's');
  let out = `${intToWords(whole)} ${plural(whole, major)}`;
  if (cents) out += ` and ${intToWords(cents)} ${plural(BigInt(cents), minor)}`;
  return (neg ? 'minus ' : '') + out;
}
