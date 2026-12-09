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
const SUP = { '⁰': '0', '¹': '1', '²': '2', '³': '3', '⁴': '4', '⁵': '5', '⁶': '6', '⁷': '7', '⁸': '8', '⁹': '9', '⁻': '-' };
/** Clean tiny floating-point noise such as sin(180°) = 1.2e-16 → 0 and 0.49999999999999994 → 0.5. */
const clean = (r) => (Math.abs(r) < 1e-15 ? 0 : Number(r.toPrecision(15)));
function tokenize(src) {
  const toks = []; let i = 0;
  let s = src.replace(/×|·/g, '*').replace(/÷/g, '/').replace(/π/g, ' pi ').replace(/√/g, ' sqrt ').replace(/∛/g, ' cbrt ').replace(/−|–/g, '-');
  s = s.replace(/[⁻⁰¹²³⁴⁵⁶⁷⁸⁹]+/g, (m) => `^(${[...m].map((c) => SUP[c]).join('')})`); // x² → x^(2), x⁻¹ → x^(-1)
  while (i < s.length) {
    const c = s[i];
    if (/\s/.test(c)) { i++; continue; }
    const num = /^(\d+\.?\d*|\.\d+)(e[+-]?\d+)?/i.exec(s.slice(i));
    if (num) { toks.push({ t: 'num', v: parseFloat(num[0]) }); i += num[0].length; if (s[i] === '.') throw new Error('Invalid number: a number cannot contain two decimal points'); continue; }
    const id = /^[a-z_]+/i.exec(s.slice(i));
    if (id) { let name = id[0].toLowerCase(); i += id[0].length; const dig = /^\d+/.exec(s.slice(i)); if (dig && Object.hasOwn(FUNCS, name + dig[0])) { name += dig[0]; i += dig[0].length; } toks.push({ t: 'id', v: name }); continue; }
    if ('+-*/^%(),!'.includes(c)) { toks.push({ t: c }); i++; continue; }
    throw new Error(`Unexpected character “${c}”`);
  }
  return toks;
}
const REAL = (name, ok) => (x, m) => { if (!ok(x)) throw new Error(name); return x; };
export function evaluate(src, { angle = 'rad' } = {}) {
  if (!String(src).trim()) throw new Error('Enter an expression');
  if (src.length > 500) throw new Error('Expression is too long');
  const rad = (x) => (angle === 'deg' ? (x * Math.PI) / 180 : x), fromRad = (x) => (angle === 'deg' ? (x * 180) / Math.PI : x);
  const unit = angle === 'deg' ? 'degrees' : 'radians';
  const F = {
    sin: (x) => clean(Math.sin(rad(x))), cos: (x) => clean(Math.cos(rad(x))),
    tan: (x) => { const c = clean(Math.cos(rad(x))); if (c === 0) throw new Error(`tan is undefined at ${formatNumber(x)} ${unit}`); return clean(Math.tan(rad(x))); },
    asin: (x) => { if (x < -1 || x > 1) throw new Error('asin needs a value between -1 and 1'); return clean(fromRad(Math.asin(x))); },
    acos: (x) => { if (x < -1 || x > 1) throw new Error('acos needs a value between -1 and 1'); return clean(fromRad(Math.acos(x))); },
    atan: (x) => clean(fromRad(Math.atan(x))),
    sqrt: (x) => { if (x < 0) throw new Error('The square root of a negative number is not a real number'); return Math.sqrt(x); },
    ln: (x) => { if (x <= 0) throw new Error('ln needs a number greater than 0'); return Math.log(x); },
    log: (x) => { if (x <= 0) throw new Error('log needs a number greater than 0'); return clean(Math.log10(x)); },
    log10: (x) => { if (x <= 0) throw new Error('log needs a number greater than 0'); return clean(Math.log10(x)); },
    log2: (x) => { if (x <= 0) throw new Error('log2 needs a number greater than 0'); return clean(Math.log2(x)); },
  };
  const toks = tokenize(src); let p = 0;
  const peek = (k = 0) => toks[p + k]?.t; const next = () => toks[p++];
  const expect = (t) => { if (peek() !== t) throw new Error(t === ')' ? 'Missing closing bracket “)”' : `Expected “${t}”`); p++; };
  const startsOperand = (k) => { const t = toks[p + k]; return !!t && (t.t === 'num' || t.t === '(' || t.t === '-' || t.t === '+' || (t.t === 'id' && t.v !== 'mod')); };
  const startsModOperand = () => { const t = toks[p + 1]; return !!t && (t.t === 'num' || t.t === '(' || (t.t === 'id' && t.v !== 'mod')); }; // "7%3" is modulo, "50%+1" is percent
  function expr() { let v = term(); while (peek() === '+' || peek() === '-') v = next().t === '+' ? v + term() : v - term(); return v; }
  function modulo(a, b) { if (b === 0) throw new Error('Division by zero (modulo 0)'); return a % b; }
  function term() {
    let v = unary();
    for (;;) {
      const t = peek();
      if (t === '*') { p++; v *= unary(); }
      else if (t === '/') { p++; const d = unary(); if (d === 0) throw new Error('Division by zero'); v /= d; }
      else if (t === '%') { p++; v = modulo(v, unary()); }
      else if (t === 'id' && toks[p].v === 'mod') { p++; v = modulo(v, unary()); }
      else if (t === '(' || t === 'num' || t === 'id') v *= unary(); // implicit multiplication: 2(3), 2pi
      else break;
    }
    return v;
  }
  function unary() { if (peek() === '-') { p++; return -unary(); } if (peek() === '+') { p++; return unary(); } return power(); }
  function power() {
    const b = postfix();
    if (peek() === '^') { p++; const e = unary(); if (b === 0 && e < 0) throw new Error('Division by zero (0 to a negative power)'); const r = Math.pow(b, e); if (Number.isNaN(r)) throw new Error('The result is not a real number'); return r; }
    return b;
  }
  function postfix() {
    let v = primary();
    for (;;) {
      if (peek() === '!') { p++; v = factorial(v); }
      else if (peek() === '%' && !startsModOperand()) { p++; v /= 100; } // "50%" = 0.5, "7 % 3" stays modulo
      else break;
    }
    return v;
  }
  function primary() {
    const t = next();
    if (!t) throw new Error('The expression ends unexpectedly. Check for a missing number or bracket');
    if (t.t === 'num') return t.v;
    if (t.t === '(') { const v = expr(); expect(')'); return v; }
    if (t.t === 'id') {
      if (Object.hasOwn(CONSTS, t.v) && peek() !== '(') return CONSTS[t.v];
      const f = Object.hasOwn(F, t.v) ? F[t.v] : Object.hasOwn(FUNCS, t.v) ? ((x) => FUNCS[t.v](x, { toRad: rad, fromRad })) : null; if (!f) throw new Error(`Unknown name “${t.v}”`);
      let a;
      if (peek() === '(') { p++; if (peek() === ')') throw new Error(`${t.v} needs a number inside the brackets`); a = expr(); expect(')'); }
      else if (startsOperand(0)) { a = peek() === '-' ? (p++, -power()) : power(); } // √16, sin 30
      else throw new Error(`${t.v} needs a number or a bracket, for example ${t.v}(4)`);
      return f(a);
    }
    throw new Error(`Unexpected “${t.t}”`);
  }
  const v = expr();
  if (p < toks.length) throw new Error(`Unexpected “${toks[p].t === 'num' ? toks[p].v : toks[p].t === 'id' ? toks[p].v : toks[p].t}”`);
  if (Number.isNaN(v)) throw new Error('The result is not a real number');
  if (!Number.isFinite(v)) throw new Error('The result is too large to display');
  return v;
}
export function formatNumber(v, digits = 12) {
  if (Object.is(v, -0)) v = 0;
  const r = Number(v.toPrecision(digits));
  if (Math.abs(r) >= 1e15 || (Math.abs(r) < 1e-9 && r !== 0)) return r.toExponential(8).replace(/\.?0+e/, 'e');
  return String(r);
}
