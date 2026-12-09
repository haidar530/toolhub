// Minimal strict JSON scanner used only to locate the first syntax error (V8 messages do not always include a position).
function locateError(t) {
  let i = 0; const ws = () => { while (i < t.length && /[ \t\n\r]/.test(t[i])) i++; }; const fail = (m) => { throw { pos: i, msg: m }; };
  const val = () => { ws(); const c = t[i];
    if (c === '{') { i++; ws(); if (t[i] === '}') { i++; return; } for (;;) { ws(); if (t[i] !== '"') fail('Expected a double-quoted property name'); str(); ws(); if (t[i] !== ':') fail('Expected “:” after property name'); i++; val(); ws(); if (t[i] === ',') { i++; continue; } if (t[i] === '}') { i++; return; } fail('Expected “,” or “}”'); } }
    if (c === '[') { i++; ws(); if (t[i] === ']') { i++; return; } for (;;) { val(); ws(); if (t[i] === ',') { i++; continue; } if (t[i] === ']') { i++; return; } fail('Expected “,” or “]”'); } }
    if (c === '"') return str();
    const m = /^(-?(0|[1-9]\d*)(\.\d+)?([eE][+-]?\d+)?|true|false|null)/.exec(t.slice(i)); if (m) { i += m[0].length; return; }
    if (i >= t.length) fail('Unexpected end of JSON'); fail(`Unexpected character “${t[i]}”`); };
  const str = () => { i++; while (i < t.length && t[i] !== '"') { if (t[i] === '\\') i++; else if (t[i] === '\n') fail('Unescaped line break in string'); i++; } if (i >= t.length) fail('Unterminated string'); i++; };
  try { val(); ws(); if (i < t.length) fail('Unexpected content after the JSON value'); } catch (e) { if (e && typeof e.pos === 'number') return e; throw e; }
  return null;
}
export function parseJson(text) {
  if (!text.trim()) return { ok: false, message: 'Enter some JSON first.' };
  try { return { ok: true, value: JSON.parse(text) }; } catch (e) {
    const msg = String(e.message); let pos = null; let friendly = null;
    const m = /position (\d+)/.exec(msg); if (m) pos = Number(m[1]);
    const lc = /line (\d+) column (\d+)/.exec(msg);
    let line, column;
    if (lc) { line = Number(lc[1]); column = Number(lc[2]); }
    else if (pos != null) { const before = text.slice(0, pos); line = before.split('\n').length; column = pos - before.lastIndexOf('\n'); }
    if (line === undefined) { const loc = locateError(text); if (loc) { pos = Math.min(loc.pos, text.length); const before = text.slice(0, pos); line = before.split('\n').length; column = pos - before.lastIndexOf('\n'); friendly = loc.msg; } }
    return { ok: false, message: friendly || msg.replace(/^JSON\.parse: /, ''), line, column, position: pos };
  }
}
const sortDeep = (v) => (Array.isArray(v) ? v.map(sortDeep) : v && typeof v === 'object' ? Object.fromEntries(Object.keys(v).sort().map((k) => [k, sortDeep(v[k])])) : v);
export function formatJson(text, { indent = 2, sortKeys = false } = {}) {
  const r = parseJson(text); if (!r.ok) return r;
  const val = sortKeys ? sortDeep(r.value) : r.value;
  return { ok: true, text: JSON.stringify(val, null, indent === 'tab' ? '\t' : indent) };
}
export function minifyJson(text) { const r = parseJson(text); return r.ok ? { ok: true, text: JSON.stringify(r.value) } : r; }
/**
 * Describes a parsed JSON value.
 *  - keys: every property NAME of every object at any depth (array positions are not keys; a key repeated in different objects counts each time)
 *  - topLevel: number of keys (object) or items (array) at the top level
 *  - objects / arrays: how many containers of each kind exist (the top-level value included)
 *  - depth: nesting depth of containers; the top-level container is 1, a scalar is 0
 */
export function describeJson(v) {
  const type = Array.isArray(v) ? 'array' : v === null ? 'null' : typeof v;
  let keys = 0, objects = 0, arrays = 0, depth = 0;
  (function walk(x, d) {
    if (Array.isArray(x)) { arrays++; depth = Math.max(depth, d); for (const it of x) walk(it, d + 1); }
    else if (x && typeof x === 'object') { objects++; depth = Math.max(depth, d); for (const k of Object.keys(x)) { keys++; walk(x[k], d + 1); } }
  })(v, 1);
  const topLevel = Array.isArray(v) ? v.length : type === 'object' ? Object.keys(v).length : 0;
  return { type, topLevel, size: topLevel, keys, totalKeys: keys, objects, arrays, depth };
}
