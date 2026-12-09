// Simplified Unicode bidirectional handling (strong R/L letters, digits, neutrals) plus the standard L2 line reordering.
// Good for Arabic/Hebrew paragraphs with embedded Latin text and numbers; it does not implement embeddings/isolates.
import { isRtlCp } from './fonts.js';

const RTL_DIGIT = (cp) => cp >= 0x660 && cp <= 0x669;
const NOT_LETTER = /[^\p{L}\p{M}\p{Nd}]/u;
/** 'R' strong right-to-left, 'L' strong left-to-right (letters and digits), 'N' neutral */
export function charClass(ch) { const cp = ch.codePointAt(0); if (RTL_DIGIT(cp)) return 'L'; if (isRtlCp(cp)) return /\p{M}/u.test(ch) ? 'M' : 'R'; if (NOT_LETTER.test(ch)) return 'N'; return 'L'; }
export const hasRtl = (text) => { for (const ch of text) if (isRtlCp(ch.codePointAt(0)) && !RTL_DIGIT(ch.codePointAt(0))) return true; return false; };
/** first strong character decides the paragraph direction */
export function baseDirection(text) { for (const ch of text) { const c = charClass(ch); if (c === 'R') return true; if (c === 'L') return false; } return false; }

/** embedding level for each character (array of strings, one per code point) */
export function levelsFor(chars, baseRtl) {
  const n = chars.length, cls = chars.map(charClass), lv = new Array(n), b = baseRtl ? 1 : 0;
  // marks follow their base character
  for (let i = 0; i < n; i++) if (cls[i] === 'M') { let j = i - 1; while (j >= 0 && cls[j] === 'M') j--; cls[i] = j >= 0 ? cls[j] : 'R'; }
  for (let i = 0; i < n; i++) {
    let c = cls[i];
    if (c === 'N') {
      let p = i - 1; while (p >= 0 && cls[p] === 'N') p--; let q = i + 1; while (q < n && cls[q] === 'N') q++;
      const pc = p >= 0 ? cls[p] : baseRtl ? 'R' : 'L', qc = q < n ? cls[q] : baseRtl ? 'R' : 'L';
      c = pc === qc ? pc : baseRtl ? 'R' : 'L';
    }
    lv[i] = c === 'R' ? 1 : b === 1 ? 2 : 0;
  }
  return lv;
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
