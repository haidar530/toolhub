// Font mapping, loading, fallback and measuring. Word's proprietary fonts are replaced by metric-compatible open fonts
// (Calibri→Carlito, Cambria→Caladea, Arial→Liberation Sans, Times New Roman→Liberation Serif, Courier New→Liberation Mono)
// and script fonts (Noto Sans) are used for characters the main font lacks. Faces are subset-embedded so text stays selectable.
import { prepareFont } from './fontprep.js';

const STYLE = (b, i) => (b && i ? 'BoldItalic' : b ? 'Bold' : i ? 'Italic' : 'Regular');
export const FAMILY_FILES = {
  LiberationSans: (b, i) => `LiberationSans-${STYLE(b, i)}.ttf`, LiberationSerif: (b, i) => `LiberationSerif-${STYLE(b, i)}.ttf`, LiberationMono: (b, i) => `LiberationMono-${STYLE(b, i)}.ttf`,
  Carlito: (b, i) => `Carlito-${STYLE(b, i)}.ttf`, Caladea: (b, i) => `Caladea-${STYLE(b, i)}.ttf`,
  DejaVuSans: (b) => `DejaVuSans-${b ? 'Bold' : 'Regular'}.ttf`, DejaVuSerif: (b) => `DejaVuSerif-${b ? 'Bold' : 'Regular'}.ttf`,
  NotoArabic: (b) => `NotoSans-Arabic-${b ? 700 : 400}.woff`, NotoHebrew: (b) => `NotoSans-Hebrew-${b ? 700 : 400}.woff`,
  NotoDevanagari: (b) => `NotoSans-Devanagari-${b ? 700 : 400}.woff`, NotoThai: (b) => `NotoSans-Thai-${b ? 700 : 400}.woff`,
  NotoSC: () => 'NotoSansSC-400.woff',
};
const SERIF_FAMILIES = new Set(['LiberationSerif', 'Caladea', 'DejaVuSerif']);
const MAP = [
  [/^(calibri|carlito|segoe ui|candara|corbel|aptos|tahoma ui)/, 'Carlito'], [/^(cambria|caladea|constantia)/, 'Caladea'],
  [/^(georgia|dejavu serif)/, 'DejaVuSerif'], [/^(verdana|tahoma|trebuchet|lucida sans|geneva|dejavu sans|segoe)/, 'DejaVuSans'],
  [/(courier|consolas|lucida console|monaco|menlo|cascadia|mono|code|typewriter)/, 'LiberationMono'],
  [/(times|serif|garamond|palatino|book antiqua|bookman|baskerville|century schoolbook|minion|didot|rockwell|roman|sylfaen|cambria math|song|ming|simsun)/, 'LiberationSerif'],
  [/(arial|helvetica|liberation sans|swiss|franklin|century gothic|gill sans|open sans|roboto|noto sans|inter|calibri light|microsoft)/, 'LiberationSans'],
];
export function familyFor(name) { const n = (name || '').toLowerCase().trim(); for (const [re, fam] of MAP) if (re.test(n)) return fam; return 'LiberationSans'; }
export const isSerif = (fam) => SERIF_FAMILIES.has(fam);

const CTRL = new RegExp('[\\u0000-\\u0008\\u000b-\\u001f\\u007f\\u200b\\u200e\\u200f\\u2028\\u2029\\u202a-\\u202e\\u2060\\u2066-\\u2069\\ufeff\\u00ad]', 'g');
const NBSP = new RegExp('[\\u00a0\\u2007\\u202f]', 'g');
export const cleanText = (t) => t.replace(CTRL, '').replace(NBSP, ' ');
export function scriptKey(cp) {
  if ((cp >= 0x600 && cp <= 0x6ff) || (cp >= 0x750 && cp <= 0x77f) || (cp >= 0x8a0 && cp <= 0x8ff) || (cp >= 0xfb50 && cp <= 0xfdff) || (cp >= 0xfe70 && cp <= 0xfeff)) return 'NotoArabic';
  if ((cp >= 0x590 && cp <= 0x5ff) || (cp >= 0xfb1d && cp <= 0xfb4f)) return 'NotoHebrew';
  if (cp >= 0x900 && cp <= 0x97f) return 'NotoDevanagari'; if (cp >= 0xe00 && cp <= 0xe7f) return 'NotoThai';
  if ((cp >= 0x4e00 && cp <= 0x9fff) || (cp >= 0x3400 && cp <= 0x4dbf) || (cp >= 0x3000 && cp <= 0x30ff) || (cp >= 0xff00 && cp <= 0xffef) || (cp >= 0x2e80 && cp <= 0x2fdf) || (cp >= 0xf900 && cp <= 0xfaff) || (cp >= 0x31f0 && cp <= 0x31ff)) return 'NotoSC';
  return null;
}
export const isRtlCp = (cp) => (cp >= 0x590 && cp <= 0x8ff) || (cp >= 0xfb1d && cp <= 0xfdff) || (cp >= 0xfe70 && cp <= 0xfeff);

export class Face {
  constructor(file, pdfFont) {
    // pdf-lib drops GPOS mark offsets: Arabic faces use the precomposed dotted letters (no ccmp split into base + dot marks) so dots stay on their letters
    this.file = file; this.pdfFont = pdfFont; this.fk = pdfFont.embedder.font; if (/Arabic/.test(file)) { const lay = this.fk.layout.bind(this.fk); this.fk.layout = (str, feats, ...rest) => lay(str, feats ?? { ccmp: false }, ...rest); } this.upm = this.fk.unitsPerEm || 1000; this.cache = new Map(); this.cov = new Map();
    // Word sizes lines from the hhea metrics (ascent + descent + lineGap): Arial 10pt → 11.5pt, Times New Roman 12pt → 13.8pt, Calibri 11pt → 13.4pt
    this.asc = this.fk.ascent / this.upm; this.desc = -this.fk.descent / this.upm; this.gap = (this.fk.lineGap || 0) / this.upm;
    if (!(this.asc > 0)) { this.asc = 0.9; this.desc = 0.25; this.gap = 0; }
  }
  has(cp) { let v = this.cov.get(cp); if (v === undefined) { v = this.fk.hasGlyphForCodePoint(cp); this.cov.set(cp, v); } return v; }
  /** width of `text` in points at `size` (sum of glyph advances — identical to what pdf-lib draws) */
  width(text, size) { let w = this.cache.get(text); if (w === undefined) { const run = this.fk.layout(text); w = 0; for (const g of run.glyphs) w += g.advanceWidth; w /= this.upm; this.cache.set(text, w); } return w * size; }
  get lineH() { return this.asc + this.desc + this.gap; }
}

export class FontManager {
  constructor(pdfDoc, loadFont, report) { this.pdf = pdfDoc; this.loadFont = loadFont; this.report = report; this.faces = new Map(); this.pending = new Map(); this.need = new Map(); this.subst = new Map(); this.failed = new Set(); }
  fileFor(fam, b, i) { return FAMILY_FILES[fam](b, i); }
  /** load (once) and register a face; resolves to a Face or null when the file cannot be loaded */
  load(file) {
    if (this.faces.has(file)) return Promise.resolve(this.faces.get(file));
    if (!this.pending.has(file)) this.pending.set(file, (async () => {
      try { const bytes = await this.loadFont(file), f = new Face(file, await this.pdf.embedFont(prepareFont(bytes), { subset: true })); this.faces.set(file, f); return f; }
      catch { this.failed.add(file); return null; }
    })());
    return this.pending.get(file);
  }
  /** register that text in this font/style is going to be drawn */
  require(fontName, b, i, text) {
    const fam = familyFor(fontName), key = `${fam}|${b ? 1 : 0}|${i ? 1 : 0}`; let e = this.need.get(key); if (!e) this.need.set(key, (e = { fam, b: !!b, i: !!i, cps: new Set() }));
    for (const ch of cleanText(text)) e.cps.add(ch.codePointAt(0));
    if (fontName && !this.subst.has(fontName)) this.subst.set(fontName, fam);
  }
  /** load every face the document needs: primary faces, then script fallbacks, then DejaVu for whatever is still uncovered */
  async prepare() {
    const entries = [...this.need.values()];
    await Promise.all(entries.map((e) => this.load(this.fileFor(e.fam, e.b, e.i))));
    const scriptFiles = new Set();
    for (const e of entries) { const prim = this.faces.get(this.fileFor(e.fam, e.b, e.i)); if (!prim) continue; for (const cp of e.cps) { if (cp <= 32 || prim.has(cp)) continue; const k = scriptKey(cp); if (k) scriptFiles.add(this.fileFor(k, e.b, e.i)); } }
    await Promise.all([...scriptFiles].map((f) => this.load(f)));
    const dejavu = new Set();
    for (const e of entries) {
      const prim = this.faces.get(this.fileFor(e.fam, e.b, e.i)); if (!prim) continue;
      for (const cp of e.cps) { if (cp <= 32 || prim.has(cp)) continue; const k = scriptKey(cp), sf = k && this.faces.get(this.fileFor(k, e.b, e.i)); if (!(sf && sf.has(cp))) { dejavu.add(this.fileFor('DejaVuSans', e.b, e.i)); if (isSerif(e.fam)) dejavu.add(this.fileFor('DejaVuSerif', e.b, e.i)); } }
    }
    await Promise.all([...dejavu].map((f) => this.load(f)));
    for (const e of entries) if (!this.faces.get(this.fileFor(e.fam, e.b, e.i))) throw new Error('A required font file could not be loaded. Check your connection and try again.');
  }
  primary(fontName, b, i) { const fam = familyFor(fontName); return { fam, face: this.faces.get(this.fileFor(fam, b, i)) }; }
  /** split text into runs that each use a single face; characters nobody covers are dropped (and reported) */
  segments(text, fontName, b, i) {
    const { fam, face: prim } = this.primary(fontName, b, i), out = []; text = cleanText(text); let cur = null;
    for (const ch of text) {
      const cp = ch.codePointAt(0); let f = cp <= 32 || prim.has(cp) ? prim : null;
      if (!f) { const k = scriptKey(cp), sf = k && this.faces.get(this.fileFor(k, b, i)); if (sf && sf.has(cp)) f = sf; }
      if (!f) for (const k of isSerif(fam) ? ['DejaVuSerif', 'DejaVuSans'] : ['DejaVuSans']) { const df = this.faces.get(this.fileFor(k, b, i)); if (df && df.has(cp)) { f = df; break; } }
      if (!f) { this.report.unsupported.add(ch); continue; }
      if (cur && cur.face === f) cur.text += ch; else out.push((cur = { text: ch, face: f }));
    }
    return out;
  }
}
