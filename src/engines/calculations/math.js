// Safe scientific expression evaluator (recursive descent). Never uses eval/Function.
const FUNCS = {
  sin: (x, m) => Math.sin(m.toRad(x)), cos: (x, m) => Math.cos(m.toRad(x)), tan: (x, m) => Math.tan(m.toRad(x)),
  asin: (x, m) => m.fromRad(Math.asin(x)), acos: (x, m) => m.fromRad(Math.acos(x)), atan: (x, m) => m.fromRad(Math.atan(x)),
  sinh: Math.sinh, cosh: Math.cosh, tanh: Math.tanh, ln: Math.log, log: Math.log10, log10: Math.log10, log2: Math.log2,
  sqrt: Math.sqrt, cbrt: Math.cbrt, abs: Math.abs, exp: Math.exp, floor: Math.floor, ceil: Math.ceil, round: Math.round, fact: (x) => factorial(x),
};
const CONSTS = { pi: Math.PI, e: Math.E, tau: 2 * Math.PI };
export function factorial(n) {
  if (!Number.isInteger(n) || n < 0) throw new Error('Factorial needs a non-negative whole number');
  if (n > 170) throw new Error('Factorial is too large (max 170)');
  let r = 1; for (let i = 2; i <= n; i++) r *= i; return r;
}
function tokenize(src) {
  const toks = []; let i = 0; const s = src.replace(/×/g, '*').replace(/÷/g, '/').replace(/π/g, 'pi').replace(/√/g, 'sqrt').replace(/−/g, '-');
  while (i < s.length) {
    const c = s[i];
    if (/\s/.test(c)) { i++; continue; }
    const num = /^(\d+\.?\d*|\.\d+)(e[+-]?\d+)?/i.exec(s.slice(i));
    if (num) { toks.push({ t: 'num', v: parseFloat(num[0]) }); i += num[0].length; continue; }
    const id = /^[a-z_][a-z0-9_]*/i.exec(s.slice(i));
    if (id) { toks.push({ t: 'id', v: id[0].toLowerCase() }); i += id[0].length; continue; }
    if ('+-*/^%(),!'.includes(c)) { toks.push({ t: c }); i++; continue; }
    throw new Error(`Unexpected character “${c}”`);
  }
  return toks;
}
export function evaluate(src, { angle = 'rad' } = {}) {
  if (!src.trim()) throw new Error('Enter an expression');
  if (src.length > 500) throw new Error('Expression is too long');
  const m = { toRad: (x) => (angle === 'deg' ? (x * Math.PI) / 180 : x), fromRad: (x) => (angle === 'deg' ? (x * 180) / Math.PI : x) };
  const toks = tokenize(src); let p = 0;
  const peek = () => toks[p]?.t; const next = () => toks[p++];
  const expect = (t) => { if (peek() !== t) throw new Error(`Expected “${t}”`); p++; };
  function expr() { let v = term(); while (peek() === '+' || peek() === '-') v = next().t === '+' ? v + term() : v - term(); return v; }
  function term() {
    let v = unary();
    for (;;) {
      const t = peek();
      if (t === '*') { p++; v *= unary(); }
      else if (t === '/') { p++; const d = unary(); if (d === 0) throw new Error('Division by zero'); v /= d; }
      else if (t === '%') { p++; const d = unary(); if (d === 0) throw new Error('Division by zero'); v %= d; }
      else if (t === '(' || t === 'num' || (t === 'id' && toks[p].v !== 'mod')) v *= unary(); // implicit multiplication: 2(3), 2pi
      else break;
    }
    return v;
  }
  function unary() { if (peek() === '-') { p++; return -unary(); } if (peek() === '+') { p++; return unary(); } return power(); }
  function power() { const b = postfix(); if (peek() === '^') { p++; return Math.pow(b, unary()); } return b; }
  function postfix() { let v = primary(); while (peek() === '!') { p++; v = factorial(v); } return v; }
  function primary() {
    const t = next();
    if (!t) throw new Error('Unexpected end of expression');
    if (t.t === 'num') return t.v;
    if (t.t === '(') { const v = expr(); expect(')'); return v; }
    if (t.t === 'id') {
      if (t.v in CONSTS && peek() !== '(') return CONSTS[t.v];
      const f = FUNCS[t.v]; if (!f) throw new Error(`Unknown name “${t.v}”`);
      expect('('); const a = expr(); expect(')'); return f(a, m);
    }
    throw new Error(`Unexpected “${t.t}”`);
  }
  const v = expr();
  if (p < toks.length) throw new Error(`Unexpected “${toks[p].t === 'num' ? toks[p].v : toks[p].t}”`);
  if (Number.isNaN(v)) throw new Error('Result is not a number');
  if (!Number.isFinite(v)) throw new Error('Result is too large');
  return v;
}
export function formatNumber(v, digits = 12) {
  if (Object.is(v, -0)) v = 0;
  const r = Number(v.toPrecision(digits));
  if (Math.abs(r) >= 1e15 || (Math.abs(r) < 1e-9 && r !== 0)) return r.toExponential(8).replace(/\.?0+e/, 'e');
  return String(r);
}
