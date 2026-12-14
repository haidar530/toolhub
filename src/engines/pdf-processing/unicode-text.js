// Unicode text for pdf-lib: per-script font fallback (Noto Sans Arabic/Devanagari/Hebrew/Thai/SC + DejaVu), complex-script shaping
// (Arabic joining, Devanagari conjuncts: done by @pdf-lib/fontkit's layout engine), bidirectional reordering and line breaking.
// Reuses the font manager and the bidi routines of the Word to PDF engine so both tools behave the same. Browser and Node safe.
import fontkit from '@pdf-lib/fontkit';
import regeneratorRuntime from 'regenerator-runtime';
import { FontManager, cleanText } from '../docx-render/fonts.js';
import { hasRtl, baseDirection, levelsFor, reorder } from '../docx-render/bidi.js';

globalThis.regeneratorRuntime ||= regeneratorRuntime; // required by fontkit's Indic shaper (assigned explicitly: no eval, CSP-safe)

const MIRROR = { '(': ')', ')': '(', '[': ']', ']': '[', '{': '}', '}': '{', '<': '>', '>': '<', '«': '»', '»': '«' };
const IGNORABLE = new Set([0x200b, 0x200c, 0x200d, 0xfe0e, 0xfe0f]);
const reverseCps = (s) => [...s].reverse().join('');

/** True when `text` contains anything the 14 standard PDF fonts cannot show (so the Unicode path is needed). */
export const needsUnicodeFont = (text, encodable) => { for (const ch of String(text ?? '')) { if (ch === '\n' || ch === '\r' || ch === '\t') continue; if (!encodable(ch)) return true; } return false; };

export class UnicodeText {
  /** @param pdf a pdf-lib PDFDocument  @param loadFont (file) => Promise<Uint8Array> that returns a bundled font file */
  constructor(pdf, loadFont) {
    pdf.registerFontkit(fontkit); this.report = { unsupported: new Set() }; this.fm = new FontManager(pdf, loadFont, this.report);
    this.cov = new Map(); this.dir = new Map();
  }
  /** announce text that will be drawn so the right font files are loaded; o = { font: 'Helvetica'|'TimesRoman'|'Courier'|…, bold } */
  add(text, o = {}) { this.fm.require(o.font || 'Helvetica', !!o.bold, false, String(text ?? '')); }
  async load() { await this.fm.prepare(); }
  /** characters no bundled font can draw (they are replaced by “?”) */
  get unsupported() { return [...this.report.unsupported].filter((c) => !IGNORABLE.has(c.codePointAt(0)) && c.codePointAt(0) > 31); }

  /** Replace characters nobody covers with “?” (reported in `unsupported`); invisible joiners are kept or dropped silently. */
  clean(text, o = {}) {
    const font = o.font || 'Helvetica', b = !!o.bold; let out = '';
    for (const ch of cleanText(String(text ?? '').replace(/\r/g, ''))) {
      if (ch === '\n') { out += ch; continue; }
      const k = `${font}|${b}|${ch}`; let ok = this.cov.get(k); if (ok === undefined) { ok = this.fm.segments(ch, font, b, false).length > 0; this.cov.set(k, ok); }
      out += ok ? ch : IGNORABLE.has(ch.codePointAt(0)) ? '' : '?';
    }
    return out;
  }

  _piece(chars, level, o, size) {
    const str = (level & 1 ? chars.map((c) => MIRROR[c] || c) : chars).join('');
    const segs = this.fm.segments(str, o.font || 'Helvetica', !!o.bold, false).map((s) => ({ text: s.text, face: s.face, w: s.face.width(s.text, size) }));
    return { level, segs, w: segs.reduce((a, s) => a + s.w, 0) };
  }
  _groups(text, o, size) {
    const chars = [...text], anyRtl = hasRtl(text), rtl = o.rtl ?? (anyRtl ? baseDirection(text) : false);
    const lv = anyRtl || rtl ? levelsFor(chars, rtl) : null, L = (i) => (lv ? lv[i] : 0), prim = this.fm.primary(o.font || 'Helvetica', !!o.bold, false).face, spW = prim.width(' ', size), groups = [];
    for (let i = 0; i < chars.length;) {
      if (chars[i] === ' ') { let j = i; while (chars[j + 1] === ' ') j++; const n = j - i + 1; groups.push({ space: true, n, level: L(i), w: spW * n }); i = j + 1; continue; }
      let j = i; while (j < chars.length && chars[j] !== ' ') j++;
      const pieces = []; let s = i; for (let k = i + 1; k <= j; k++) if (k === j || L(k) !== L(s)) { const p = this._piece(chars.slice(s, k), L(s), o, size); if (p.segs.length) pieces.push(p); s = k; }
      if (pieces.length) groups.push({ pieces, w: pieces.reduce((a, p) => a + p.w, 0) });
      i = j;
    }
    return { groups, rtl };
  }
  _split(g, size, maxW) {
    const cs = []; for (const p of g.pieces) for (const s of p.segs) for (const ch of [...s.text]) cs.push({ ch, level: p.level, face: s.face, w: s.face.width(ch, size) });
    const chunks = []; let cur = [], w = 0;
    const done = () => { if (!cur.length) return; const pieces = []; for (const c of cur) { let p = pieces[pieces.length - 1]; if (!p || p.level !== c.level) pieces.push((p = { level: c.level, segs: [], w: 0 })); let s = p.segs[p.segs.length - 1]; if (!s || s.face !== c.face) p.segs.push((s = { text: '', face: c.face, w: 0 })); s.text += c.ch; s.w += c.w; p.w += c.w; } chunks.push({ pieces, w: pieces.reduce((a, p) => a + p.w, 0) }); cur = []; w = 0; };
    for (const c of cs) { if (w + c.w > maxW && cur.length) done(); cur.push(c); w += c.w; } done();
    return chunks;
  }
  _line(groups, rtl) {
    const items = []; let lh = 0;
    for (const g of groups) { if (g.space) items.push(g); else for (const p of g.pieces) { items.push(p); for (const s of p.segs) lh = Math.max(lh, s.face.lineH); } }
    const ordered = reorder(items); return { items: ordered, w: items.reduce((a, i) => a + i.w, 0), rtl, faceLH: lh };
  }

  /** One logical line of text laid out visually (no wrapping). */
  line(text, o, size) { const { groups, rtl } = this._groups(this.clean(text, o).replace(/\n/g, ' '), o, size); return this._line(groups, rtl); }
  width(text, o, size) { return this.line(text, o, size).w; }
  /** One paragraph (no newlines) wrapped to maxW. Returns { lines, rtl }. Words longer than a line are split between characters. */
  wrap(text, o, size, maxW) {
    const { groups, rtl } = this._groups(this.clean(text, o).replace(/\n/g, ' '), o, size), lines = []; let cur = [], w = 0;
    const push = () => { while (cur.length && cur[cur.length - 1].space) cur.pop(); lines.push(this._line(cur, rtl)); cur = []; w = 0; };
    for (const g of groups) {
      if (g.space) { if (!cur.length && lines.length) continue; cur.push(g); w += g.w; continue; }
      if (w + g.w > maxW && cur.some((a) => !a.space)) push();
      if (g.w > maxW) { for (const part of this._split(g, size, maxW)) { if (w + part.w > maxW && cur.length) push(); cur.push(part); w += part.w; } continue; }
      cur.push(g); w += g.w;
    }
    push(); return { lines, rtl };
  }

  /** the string to hand to pdf-lib so the *visual* result is right: fontkit lays RTL runs out reversed, LTR runs as written */
  _visual(text, face, level) {
    const k = `${face.file}|${text}`; let d = this.dir.get(k); if (d === undefined) { try { d = face.fk.layout(text).direction === 'rtl'; } catch { d = false; } this.dir.set(k, d); }
    return (level & 1) === (d ? 1 : 0) ? text : reverseCps(text);
  }
  /** Draw a laid-out line with its baseline at y. With boxW, right-to-left lines are right-aligned inside [x, x + boxW]. */
  draw(page, line, { x, y, size, color, boxW } = {}) {
    let cx = boxW != null && line.rtl ? x + boxW - line.w : x;
    for (const it of line.items) {
      if (!it.space) { const segs = it.level & 1 ? [...it.segs].reverse() : it.segs; let sx = cx; for (const s of segs) { page.drawText(this._visual(s.text, s.face, it.level), { x: sx, y, size, font: s.face.pdfFont, color }); sx += s.w; } }
      cx += it.w;
    }
  }
}
