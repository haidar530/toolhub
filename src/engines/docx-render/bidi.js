// Unicode bidirectional algorithm (UAX #9) for a single paragraph without explicit embeddings/isolates:
// weak types (W1–W7: numbers, separators, marks), neutrals (N1–N2), implicit levels (I1–I2) and the standard L2 line reordering.
// Covers Arabic/Urdu/Persian/Hebrew paragraphs with embedded Latin text and numbers (Western, Arabic-Indic and Persian digits).
import { isRtlCp } from './fonts.js';

const cache = new Map();
/** bidi type of a character: L R AL EN AN ES ET CS NSM WS ON */
export function bidiType(ch) {
  const cp = ch.codePointAt(0); let t = cache.get(cp); if (t) return t;
  if ((cp >= 0x30 && cp <= 0x39) || (cp >= 0x6f0 && cp <= 0x6f9) || (cp >= 0xff10 && cp <= 0xff19) || (cp >= 0x2070 && cp <= 0x2089 && /\p{Nd}|\p{No}/u.test(ch))) t = 'EN';
  else if ((cp >= 0x660 && cp <= 0x669) || cp === 0x66b || cp === 0x66c) t = 'AN';
  else if (/\p{M}/u.test(ch)) t = 'NSM';
  else if (cp === 0x60c || cp === 0x2c || cp === 0x2e || cp === 0x2f || cp === 0x3a || cp === 0xa0 || cp === 0x202f) t = 'CS';
  else if (cp === 0x2b || cp === 0x2d || cp === 0x2212) t = 'ES';
  else if (cp === 0x23 || cp === 0x24 || cp === 0x25 || cp === 0x2030 || cp === 0xb0 || cp === 0x66a || /\p{Sc}/u.test(ch)) t = 'ET';
  else if (/\s/u.test(ch)) t = 'WS';
  else if ((cp >= 0x590 && cp <= 0x5ff) || (cp >= 0xfb1d && cp <= 0xfb4f)) t = /\p{L}/u.test(ch) ? 'R' : 'ON';
  else if (isRtlCp(cp)) t = /\p{L}/u.test(ch) || cp === 0x61b || cp === 0x61f || cp === 0x640 || cp === 0x6d4 ? 'AL' : 'ON';
  else if (/\p{L}|\p{Nd}|\p{Nl}/u.test(ch)) t = 'L';
  else t = 'ON';
  cache.set(cp, t); return t;
}
export const hasRtl = (text) => { for (const ch of text) { const t = bidiType(ch); if (t === 'R' || t === 'AL') return true; } return false; };
/** first strong character decides the paragraph direction (true = right-to-left) */
export function baseDirection(text) { for (const ch of text) { const t = bidiType(ch); if (t === 'R' || t === 'AL') return true; if (t === 'L') return false; } return false; }

/** embedding level for each character (array of strings, one per code point) */
export function levelsFor(chars, baseRtl) {
  const n = chars.length, base = baseRtl ? 1 : 0, sos = baseRtl ? 'R' : 'L', t = chars.map(bidiType);
  // W1: marks take the type of the previous character
  for (let i = 0; i < n; i++) if (t[i] === 'NSM') t[i] = i ? (t[i - 1] === 'NSM' ? sos : t[i - 1]) : sos;
  // W2: European numbers after Arabic letters become Arabic numbers; W3: AL → R
  let strong = sos; for (let i = 0; i < n; i++) { if (t[i] === 'L' || t[i] === 'R' || t[i] === 'AL') strong = t[i]; else if (t[i] === 'EN' && strong === 'AL') t[i] = 'AN'; }
  for (let i = 0; i < n; i++) if (t[i] === 'AL') t[i] = 'R';
  // W4: a single separator between two numbers of the same type joins them
  for (let i = 1; i < n - 1; i++) { if (t[i] === 'ES' && t[i - 1] === 'EN' && t[i + 1] === 'EN') t[i] = 'EN'; else if (t[i] === 'CS' && (t[i - 1] === 'EN' || t[i - 1] === 'AN') && t[i + 1] === t[i - 1]) t[i] = t[i - 1]; }
  // W5: terminators next to European numbers become numbers
  for (let i = 0; i < n; i++) if (t[i] === 'ET') { let j = i; while (j < n && t[j] === 'ET') j++; if ((i > 0 && t[i - 1] === 'EN') || (j < n && t[j] === 'EN')) for (let k = i; k < j; k++) t[k] = 'EN'; i = j - 1; }
  // W6: leftover separators/terminators are neutral
  for (let i = 0; i < n; i++) if (t[i] === 'ES' || t[i] === 'ET' || t[i] === 'CS') t[i] = 'ON';
  // W7: European numbers after left-to-right text are left-to-right
  strong = sos; for (let i = 0; i < n; i++) { if (t[i] === 'L' || t[i] === 'R') strong = t[i]; else if (t[i] === 'EN' && strong === 'L') t[i] = 'L'; }
  // N1/N2: neutrals between the same direction take it (numbers count as R); otherwise the paragraph direction
  const dir = (x) => (x === 'L' ? 'L' : 'R');
  for (let i = 0; i < n; i++) if (t[i] === 'WS' || t[i] === 'ON') {
    let j = i; while (j < n && (t[j] === 'WS' || t[j] === 'ON')) j++;
    const before = i > 0 ? dir(t[i - 1]) : sos, after = j < n ? dir(t[j]) : sos, d = before === after ? before : sos;
    for (let k = i; k < j; k++) t[k] = d; i = j - 1;
  }
  // I1/I2: implicit levels
  return t.map((x) => (base === 0 ? (x === 'L' ? 0 : x === 'R' ? 1 : 2) : x === 'R' ? 1 : 2));
}

/** L2: reverse every maximal run at or above each level, from highest to lowest odd level */
export function reorder(atoms) {
  const out = atoms.slice(); let max = 0, minOdd = 99;
  for (const a of out) { if (a.level > max) max = a.level; if (a.level & 1 && a.level < minOdd) minOdd = a.level; }
  for (let lvl = max; lvl >= minOdd && lvl > 0; lvl--) {
    for (let i = 0; i < out.length;) { if (out[i].level >= lvl) { let j = i; while (j < out.length && out[j].level >= lvl) j++; const seg = out.slice(i, j).reverse(); for (let k = 0; k < seg.length; k++) out[i + k] = seg[k]; i = j; } else i++; }
  }
  return out;
}
