// Output file names: sanitising a user-typed name, keeping the correct extension and numbering multi-file downloads.
// Pure functions (no DOM) so they can be unit-tested. Unicode (Arabic, Urdu, Persian, CJK, accents ...) is kept; only characters that are
// illegal or dangerous in file names are removed.

export const MAX_BASE = 100; // characters (code points) of the base name
const RESERVED = /^(con|prn|aux|nul|com[1-9]|lpt[1-9])$/i; // Windows device names
// control chars, path/shell-illegal characters, and bidi override/isolate marks that can spoof an extension (e.g. a right-to-left override that makes "name-fdp.exe" look like a PDF)
const BAD = new RegExp('[\\u0000-\\u001f\\u007f-\\u009f\\\\/:*?"<>|\\u200e\\u200f\\u202a-\\u202e\\u2066-\\u2069\\ufeff\\u2028\\u2029]', 'g');

/** Extension of a file name including the dot, lower-case ('' if none). */
export function extOf(name) { const m = /\.([A-Za-z0-9]{1,8})$/.exec(String(name || '')); return m ? '.' + m[1].toLowerCase() : ''; }
/** File name without its final extension. */
export function stemOf(name) { const s = String(name || ''); const e = extOf(s); return e ? s.slice(0, s.length - e.length) : s; }

const SAME = [['.jpg', '.jpeg'], ['.htm', '.html'], ['.tif', '.tiff']];
const sameExt = (a, b) => a === b || SAME.some(([x, y]) => (a === x && b === y) || (a === y && b === x));

/**
 * Clean a user-typed base name. `ext` (e.g. '.pdf') is removed from the end if the user typed it, so extensions never double up.
 * Returns '' when nothing usable is left (callers then fall back to the default name).
 */
export function sanitizeBaseName(input, ext = '') {
  let s = String(input ?? '').normalize('NFC').replace(BAD, ' ').replace(/\s+/g, ' ').trim();
  // remove a typed extension that matches the real one (any case), repeatedly: "report.pdf.pdf" -> "report"
  for (let i = 0; i < 4 && ext; i++) { const e = extOf(s); if (e && sameExt(e, ext.toLowerCase())) s = s.slice(0, s.length - e.length).trim(); else break; }
  s = s.replace(/^[.\s]+|[.\s]+$/g, ''); // no leading/trailing dots or spaces (hidden files, Windows trimming)
  const cps = [...s]; if (cps.length > MAX_BASE) s = cps.slice(0, MAX_BASE).join('').trim();
  if (RESERVED.test(s) || RESERVED.test(s.split('.')[0])) s = s + '-file';
  return s;
}

/**
 * Final download name.
 *  original: the name the tool would use ("photo-compressed.jpg")
 *  custom:   what the user typed (may be empty)
 *  index/total: 1-based position when several files are produced; numbered as "<name>-<n>" (zero-padded for 10+ files).
 */
export function buildFileName(original, custom, { index, total } = {}) {
  const ext = extOf(original);
  const base = sanitizeBaseName(custom, ext);
  if (!base) return original; // empty (or unusable) field: keep the tool's own sensible default
  const many = total > 1 && index >= 1;
  const width = String(total || 1).length;
  const num = many ? '-' + String(index).padStart(width, '0') : '';
  return `${base}${num}${ext}`;
}

/** Name for a file inside a ZIP, keeping the tool's own names when no custom name is typed and numbering otherwise. Duplicates get -2, -3 ... */
export function zipEntryNames(originals, custom) {
  const used = new Map(); const total = originals.length;
  return originals.map((o, i) => {
    let n = buildFileName(o, custom, { index: i + 1, total });
    const k = (used.get(n) || 0) + 1; used.set(n, k);
    if (k > 1) { const e = extOf(n); n = `${stemOf(n)}-${k}${e}`; }
    return n;
  });
}
