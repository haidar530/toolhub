// Unicode "fancy text": maps letters/digits to look-alike code points. Output is plain Unicode text, not a font.
const A = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ', a = 'abcdefghijklmnopqrstuvwxyz', D = '0123456789';
const range = (start, n) => Array.from({ length: n }, (_, i) => String.fromCodePoint(start + i));
const build = (upper, lower, digits, exceptions = {}) => {
  const m = {};
  [...A].forEach((c, i) => (m[c] = upper ? upper[i] : c)); [...a].forEach((c, i) => (m[c] = lower ? lower[i] : c)); [...D].forEach((c, i) => (m[c] = digits ? digits[i] : c));
  return Object.assign(m, exceptions);
};
const style = (name, map) => ({ name, map });
export const STYLES = {
  bold: style('Bold', build(range(0x1d400, 26), range(0x1d41a, 26), range(0x1d7ce, 10))),
  italic: style('Italic', build(range(0x1d434, 26), range(0x1d44e, 26), null, { h: 'ℎ' })),
  boldItalic: style('Bold Italic', build(range(0x1d468, 26), range(0x1d482, 26), range(0x1d7ce, 10))),
  sans: style('Sans-serif', build(range(0x1d5a0, 26), range(0x1d5ba, 26), range(0x1d7e2, 10))),
  sansBold: style('Sans-serif Bold', build(range(0x1d5d4, 26), range(0x1d5ee, 26), range(0x1d7ec, 10))),
  sansItalic: style('Sans-serif Italic', build(range(0x1d608, 26), range(0x1d622, 26), null)),
  script: style('Script', build(range(0x1d49c, 26), range(0x1d4b6, 26), null, { B: 'ℬ', E: 'ℰ', F: 'ℱ', H: 'ℋ', I: 'ℐ', L: 'ℒ', M: 'ℳ', R: 'ℛ', e: 'ℯ', g: 'ℊ', o: 'ℴ' })),
  boldScript: style('Bold Script', build(range(0x1d4d0, 26), range(0x1d4ea, 26), range(0x1d7ce, 10))),
  fraktur: style('Fraktur', build(range(0x1d504, 26), range(0x1d51e, 26), null, { C: 'ℭ', H: 'ℌ', I: 'ℑ', R: 'ℜ', Z: 'ℨ' })),
  boldFraktur: style('Bold Fraktur', build(range(0x1d56c, 26), range(0x1d586, 26), null)),
  doubleStruck: style('Double-struck', build(range(0x1d538, 26), range(0x1d552, 26), range(0x1d7d8, 10), { C: 'ℂ', H: 'ℍ', N: 'ℕ', P: 'ℙ', Q: 'ℚ', R: 'ℝ', Z: 'ℤ' })),
  monospace: style('Monospace', build(range(0x1d670, 26), range(0x1d68a, 26), range(0x1d7f6, 10))),
  circled: style('Circled', build(range(0x24b6, 26), range(0x24d0, 26), ['⓪', ...range(0x2460, 9)])),
  fullwidth: style('Fullwidth', build(range(0xff21, 26), range(0xff41, 26), range(0xff10, 10))),
  smallCaps: style('Small caps', build(null, [...'ᴀʙᴄᴅᴇꜰɢʜɪᴊᴋʟᴍɴᴏᴘǫʀsᴛᴜᴠᴡxʏᴢ'], null)),
};
export const CURSIVE_KEYS = ['script', 'boldScript'];
export function convert(text, key) {
  const map = STYLES[key].map;
  return [...text].map((c) => map[c] ?? c).join('');
}
export const strike = (t) => [...t].map((c) => (c === '\n' ? c : c + '̶')).join('');
export const underline = (t) => [...t].map((c) => (c === '\n' ? c : c + '̲')).join('');
export const upsideDown = (t) => { const m = { a: 'ɐ', b: 'q', c: 'ɔ', d: 'p', e: 'ǝ', f: 'ɟ', g: 'ƃ', h: 'ɥ', i: 'ᴉ', j: 'ɾ', k: 'ʞ', l: 'l', m: 'ɯ', n: 'u', o: 'o', p: 'd', q: 'b', r: 'ɹ', s: 's', t: 'ʇ', u: 'n', v: 'ʌ', w: 'ʍ', x: 'x', y: 'ʎ', z: 'z', '.': '˙', ',': "'", '?': '¿', '!': '¡', '(': ')', ')': '(' }; return [...t.toLowerCase()].reverse().map((c) => m[c] ?? c).join(''); };
