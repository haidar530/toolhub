// Layout: paragraphs → lines, tables → rows, blocks → a flat list of items with heights. Coordinates are points,
// x measured from the left edge of the container the blocks are laid out in. Pagination lives in flow.js.
import { cleanText, isRtlCp, scriptKey } from './fonts.js';
import { hasRtl, levelsFor, reorder } from './bidi.js';
import { merge } from './parse.js';

const DEFAULT_FONT = 'Times New Roman', DEFAULT_SIZE = 10;
const CJK = (cp) => scriptKey(cp) === 'NotoSC';
const isSpace = (ch) => ch === ' ' || ch === '\t' || ch === '\n';
let unitCounter = 0;

function borderSpec(b) {
  if (!b || !b.val || b.val === 'nil' || b.val === 'none') return null;
  const dbl = /double|triple/.test(b.val), dash = /dash/i.test(b.val) ? [3, 2] : /dot/i.test(b.val) ? [1, 1.5] : null;
  return { w: Math.max(0.25, b.sz || 0.5) * (b.val === 'thick' ? 2 : 1), color: b.color || '000000', dbl, dash, space: b.space || 0 };
}

export function createLayout(env) {
  const { fm, report } = env;

  // ---------------- paragraph ----------------
  function styleOf(r, scale = 1) {
    let size = (r.sz ?? DEFAULT_SIZE), shift = 0; if (r.va === 'superscript') { shift = size * 0.33; size *= 0.65; } else if (r.va === 'subscript') { shift = -size * 0.14; size *= 0.65; }
    return { font: r.font?.hAnsi || r.font?.ascii || DEFAULT_FONT, b: !!r.b, i: !!r.i, size: size * scale, color: r.color && r.color !== 'auto' ? r.color : '000000', u: !!r.u, strike: !!r.strike, hl: r.highlight || null, shd: r.shd || null, shift, spacing: r.spacing || 0 };
  }

  /** text → word/space atoms for one level-uniform piece */
  function textAtoms(text, st, link, level, out) {
    const push = (word, brk) => {
      const segs = fm.segments(word, st.font, st.b, st.i).map((s) => ({ ...s, w: s.face.width(s.text, st.size) + (st.spacing ? st.spacing * [...s.text].length : 0) }));
      if (!segs.length) return; out.push({ k: 'word', segs, w: segs.reduce((a, s) => a + s.w, 0), st, link, level, brk });
    };
    let buf = '', brk = false;
    const flush = () => { if (buf) { push(buf, brk); buf = ''; brk = false; } };
    const chars = [...text];
    for (let i = 0; i < chars.length; i++) {
      const ch = chars[i];
      if (ch === ' ') {
        flush(); let n = 1; while (chars[i + 1] === ' ') { n++; i++; }
        const { face } = fm.primary(st.font, st.b, st.i); out.push({ k: 'space', w: face.width(' ', st.size) * n + (st.spacing || 0) * n, st, face, link, level, n });
      } else if (CJK(ch.codePointAt(0))) { flush(); buf = ch; brk = true; flush(); }
      else { buf += ch; if ((ch === '-' || ch === '–' || ch === '—' || ch === '/') && i + 1 < chars.length && /\p{L}/u.test(chars[i + 1])) { flush(); brk = true; } }
    }
    flush();
  }

  const lineMetrics = (atoms, markStyle) => {
    let asc = 0, desc = 0, any = false;
    for (const a of atoms) {
      if (a.k === 'word') { const f = fm.primary(a.st.font, a.st.b, a.st.i).face, sz = a.st.size; /* line height follows the run's own font, not the fallback glyph font */ asc = Math.max(asc, (f.asc + f.gap) * sz + (a.st.shift > 0 ? a.st.shift : 0)); desc = Math.max(desc, f.desc * sz - (a.st.shift < 0 ? a.st.shift : 0)); any = true; }
      else if (a.k === 'space' || a.k === 'tab') { const { face } = fm.primary(a.st.font, a.st.b, a.st.i); asc = Math.max(asc, (face.asc + face.gap) * a.st.size); desc = Math.max(desc, face.desc * a.st.size); any = true; }
      else if (a.k === 'img') { asc = Math.max(asc, a.h); any = true; }
    }
    if (!any && markStyle) { const { face } = fm.primary(markStyle.font, markStyle.b, markStyle.i); asc = (face.asc + face.gap) * markStyle.size; desc = face.desc * markStyle.size; }
    return { asc, desc };
  };

  function layoutParagraph(p, width, fields, opts = {}) {
    const pp = p.p, sp = pp.spacing || {}, ind = pp.ind || {}, L = ind.left || 0, Rr = ind.right || 0, F = ind.first || 0, markSt = styleOf(p.mark || p.base || {});
    const rtlPara = !!pp.bidi, unit = { id: ++unitCounter, keepNext: !!pp.keepNext, keepLines: !!pp.keepLines, pbb: !!pp.pageBreakBefore && !opts.noPbb, widow: pp.widow !== false, style: pp.pStyle || '', contextual: !!pp.contextual };
    // --- gather text for bidi + create atoms
    const entries = []; let fullText = '';
    for (const it of p.items) {
      if (it.t === 'text') { let t = cleanText(it.text); if (it.r.caps) t = t.toUpperCase(); entries.push({ it, text: t, start: fullText.length }); fullText += t; }
      else if (it.t === 'field') { const t = String(fields?.[it.name] ?? (it.name === 'PAGE' ? '1' : '1')); entries.push({ it, text: t, start: fullText.length }); fullText += t; }
      else if (it.t === 'tab' || it.t === 'br') { entries.push({ it, text: ' ', start: fullText.length }); fullText += ' '; }
      else entries.push({ it, text: '', start: fullText.length });
    }
    const needBidi = rtlPara || hasRtl(fullText), chars = needBidi ? [...fullText] : null, levels = needBidi ? levelsFor(chars, rtlPara) : null;
    // map code-point index → utf16 index is only needed with surrogates; fullText is processed by code points, so build a cp offset table
    const cpOffset = needBidi ? (() => { const m = []; let u = 0; for (const ch of chars) { m.push(u); u += ch.length; } m.push(u); return m; })() : null;
    const levelAt = (u16) => { if (!needBidi) return 0; let lo = 0, hi = chars.length - 1; while (lo < hi) { const mid = (lo + hi + 1) >> 1; if (cpOffset[mid] <= u16) lo = mid; else hi = mid - 1; } return levels[lo]; };

    const parts = [[]]; let atoms = parts[0], hasContentAfterBreak = false; const floats = [];
    const maxW = Math.max(20, width - L - Rr - Math.max(0, F > 0 ? F : 0));
    for (const { it, text, start } of entries) {
      switch (it.t) {
        case 'text': case 'field': {
          const st = styleOf(it.r); const sc = it.r.smallCaps && !it.r.caps;
          // split into level-uniform pieces (only when the paragraph actually contains right-to-left text)
          const emit = (txt, s2, lv) => { const tmp = []; textAtoms(txt, s2, it.link, lv, tmp); for (const a of tmp) { if (a.k === 'word' && a.w > maxW) atoms.push(...splitOversize(a, maxW)); else atoms.push(a); } };
          const emitPiece = (piece, lv) => { if (sc) { for (const m of piece.match(/[a-z]+|[^a-z]+/g) || []) emit(m.toUpperCase(), /[a-z]/.test(m[0]) ? { ...st, size: st.size * 0.8 } : st, lv); } else emit(piece, st, lv); };
          if (!needBidi) emitPiece(text, 0);
          else { let off = start, buf = '', cur = null; for (const ch of text) { const lv = levelAt(off); off += ch.length; if (cur !== null && lv !== cur) { emitPiece(buf, cur); buf = ''; } cur = lv; buf += ch; } if (buf) emitPiece(buf, cur); }
          if (text.trim()) hasContentAfterBreak = true; break;
        }
        case 'tab': atoms.push({ k: 'tab', st: styleOf(it.r), level: levelAt(start) }); break;
        case 'br': atoms.push({ k: 'br', st: styleOf(it.r) }); break;
        case 'pb': case 'cb': parts.push([]); atoms = parts[parts.length - 1]; parts[parts.length - 1].marker = it.t; hasContentAfterBreak = false; break;
        case 'img': {
          const im = env.image(it.path); if (!im) { report.imagesSkipped++; break; }
          let w = it.w ?? im.w, h = it.h ?? im.h; if (it.crop) { /* crop applied at draw */ }
          const a = it.anchor;
          if (a && (a.behind || a.wrap === 'wrapNone')) { floats.push({ img: im, w, h, crop: it.crop, anchor: a }); report.imagesDrawn++; break; }
          const k = Math.min(1, (width - L - Rr) / w); if (k < 1) { w *= k; h *= k; }
          atoms.push({ k: 'img', w, h, img: im, crop: it.crop, st: styleOf(it.r), level: levelAt(start) }); report.imagesDrawn++; hasContentAfterBreak = true; break;
        }
        default: break;
      }
    }
    // --- label (list number/bullet)
    const labelAtoms = [];
    if (p.label) {
      const ls = styleOf(p.label.r); textAtoms(cleanText(p.label.text), ls, undefined, rtlPara ? 1 : 0, labelAtoms);
      if (p.label.suff === 'tab') labelAtoms.push({ k: 'tab', st: ls, level: rtlPara ? 1 : 0, label: true }); else if (p.label.suff === 'space') { const { face } = fm.primary(ls.font, ls.b, ls.i); labelAtoms.push({ k: 'space', w: face.width(' ', ls.size), st: ls, face, level: 0 }); }
    }
    // --- build lines for every part (split at page/column breaks)
    const out = []; let firstOfPara = true, afterPushed = false;
    const beforeH = sp.before || 0, afterH = sp.after || 0;
    parts.forEach((partAtoms, pi) => {
      const last = pi === parts.length - 1;
      if (pi > 0) {
        const trailingEmpty = last && !hasContentAfterBreak && !partAtoms.length;
        if (trailingEmpty && afterH) { out.push({ kind: 'space', sp: 'a', h: afterH, u: unit }); afterPushed = true; } // the paragraph mark stays with the break (Word 2013+)
        out.push({ kind: pb(partAtoms.marker), h: 0, u: unit }); if (trailingEmpty) return;
      }
      const lines = breakLines(partAtoms, pi === 0 ? labelAtoms : [], { width, L, Rr, F: pi === 0 ? F : 0, jc: pp.jc, rtl: rtlPara, tabs: pp.tabs || [], sp, markSt, first: pi === 0, lastPart: last, hangStop: F < 0 ? L : null });
      if (pi === 0 || lines.length) {
        if (firstOfPara && beforeH) out.push({ kind: 'space', sp: 'b', h: opts.noBefore ? 0 : beforeH, u: unit });
        lines.forEach((ln, i) => { ln.u = unit; ln.kind = 'line'; ln.idx = i; ln.n = lines.length; ln.box = paraBox(pp, L, Rr, width, i === 0 && firstOfPara, i === lines.length - 1 && last); out.push(ln); });
        firstOfPara = false;
      }
    });
    if (afterH && !afterPushed) out.push({ kind: 'space', sp: 'a', h: afterH, u: unit });
    if (floats.length) { const first = out.find((o) => o.kind === 'line'); if (first) first.floats = floats; else out.push({ kind: 'space', h: 0, u: unit, floats }); }
    return { items: out, unit, pp };
  }
  const pb = (m) => (m === 'cb' ? 'cb' : 'pb');
  function paraBox(pp, L, Rr, width, first, last) {
    if (!pp.shd && !pp.pBdr) return null;
    const b = pp.pBdr || {}; return { shd: pp.shd || null, x0: L, x1: width - Rr, top: first ? borderSpec(b.top) : null, bottom: last ? borderSpec(b.bottom) : null, left: borderSpec(b.left), right: borderSpec(b.right) };
  }
  function splitOversize(a, maxW) {
    const out = []; let cur = []; let w = 0; const seg = a.segs[0]; // oversize words are almost always single-segment (URLs, long strings)
    for (const s of a.segs) for (const ch of [...s.text]) { const cw = s.face.width(ch, a.st.size); if (w + cw > maxW && cur.length) { out.push(mk(cur, a, out.length)); cur = []; w = 0; } cur.push({ text: ch, face: s.face, w: cw }); w += cw; }
    if (cur.length) out.push(mk(cur, a, out.length)); void seg; return out;
  }
  function mk(chs, a, n) { const text = chs.map((c) => c.text).join(''), face = chs[0].face; return { k: 'word', segs: [{ text, face, w: chs.reduce((s, c) => s + c.w, 0) }], w: chs.reduce((s, c) => s + c.w, 0), st: a.st, link: a.link, level: a.level, brk: n > 0 }; }

  /** greedy line breaking with tab stops, alignment and justification */
  function breakLines(atomsIn, labelAtoms, o) {
    const { width, L, Rr, F, jc, rtl, tabs, sp, markSt } = o, limit = width - Rr;
    const all = [...labelAtoms, ...atomsIn], lines = [];
    const stops = () => { const s = tabs.filter((t) => t.val !== 'clear' && t.val !== 'bar').map((t) => ({ pos: t.pos, kind: t.val === 'center' ? 'center' : t.val === 'right' || t.val === 'end' ? 'right' : 'left', leader: t.leader })); if (o.hangStop != null) s.push({ pos: o.hangStop, kind: 'left' }); return s.sort((a, b) => a.pos - b.pos); };
    const tabList = stops(), lastExplicit = tabList.length ? tabList[tabList.length - 1].pos : 0, dt = env.defaultTab || 36;
    const nextStop = (x) => { for (const s of tabList) if (s.pos > x + 0.5) return s; const n = Math.floor(Math.max(x, lastExplicit) / dt + 1e-6) + 1; return { pos: n * dt, kind: 'left' }; };
    /** position atoms of a candidate line; returns {end} (right edge of content) and fills a.x */
    const place = (arr, startX) => {
      let x = startX;
      for (let k = 0; k < arr.length; k++) {
        const a = arr[k];
        if (a.k === 'tab') {
          const s = nextStop(x); let nx = s.pos;
          if (s.kind !== 'left') { let w2 = 0; for (let m = k + 1; m < arr.length && arr[m].k !== 'tab' && arr[m].k !== 'br'; m++) w2 += arr[m].w || 0; nx = s.kind === 'right' ? Math.max(x, s.pos - w2) : Math.max(x, s.pos - w2 / 2); }
          a.x = x; a.w = nx - x; a.leader = s.leader; x = nx;
        } else if (a.k === 'br') { a.x = x; a.w = 0; } else { a.x = x; x += a.w; }
      }
      return x;
    };
    const trimEnd = (arr) => { const a = arr.slice(); while (a.length && (a[a.length - 1].k === 'space' || a[a.length - 1].k === 'br')) a.pop(); return a; };
    let i = 0, first = true;
    if (!all.length) { const { asc, desc } = lineMetrics([], markSt); lines.push(finishLine([], asc, desc, 0, 0, o, true, true, 0)); return lines; }
    while (i < all.length) {
      const startX = first ? L + F : L; let j = i, lastGood = -1, lastEnd = startX; let forced = false;
      // candidate end positions = break opportunities
      while (j < all.length) {
        const a = all[j];
        if (a.k === 'br') { forced = true; j++; break; }
        // find end of next chunk (until next break opportunity)
        let e = j + 1; while (e < all.length && !(all[e - 1].k === 'space' || all[e - 1].k === 'tab' || all[e].k === 'space' || all[e].k === 'tab' || all[e].k === 'br' || all[e].brk || all[e].k === 'img' && false)) e++;
        // spaces are always attached to the end of the preceding chunk
        while (e < all.length && all[e].k === 'space') e++;
        const trial = all.slice(i, e), endX = place(trial, startX), trimmed = trimEnd(trial), contentEnd = trimmed.length ? trimmed[trimmed.length - 1].x + (trimmed[trimmed.length - 1].w || 0) : startX;
        if (contentEnd > limit + 0.01 && lastGood >= 0) break;
        lastGood = e; lastEnd = endX; j = e; if (contentEnd > limit + 0.01) break; // single chunk wider than the line: accept it
        if (all[e - 1] && all[e - 1].k === 'br') { forced = true; break; }
      }
      let lineAtoms = all.slice(i, lastGood < 0 ? j : lastGood); if (forced && j > lastGood) lineAtoms = all.slice(i, j);
      const hadBr = lineAtoms.length && lineAtoms[lineAtoms.length - 1].k === 'br'; const next = i + lineAtoms.length;
      place(lineAtoms, startX); const content = trimEnd(lineAtoms); const end = content.length ? content[content.length - 1].x + (content[content.length - 1].w || 0) : startX;
      const isLast = next >= all.length;
      lines.push(finishLine(content, ...Object.values(lineMetrics(lineAtoms, markSt)), startX, end, o, first, isLast || hadBr, isLast, 0, hadBr));
      i = next; first = false; void lastEnd;
    }
    return lines;
  }

  /** compute height/baseline, alignment shift, justification and bidi visual order for one line */
  function finishLine(content, asc, desc, startX, end, o, first, endsPara, isLastLine, hadBr) {
    const { width, L, Rr, jc, rtl, sp } = o, rightBound = width - Rr, leftBound = startX;
    let natural = asc + desc; const rule = sp.rule || 'auto'; let h = natural, base = asc;
    if (sp.line !== undefined) {
      if (rule === 'auto') { h = natural * sp.line; base = asc + (h - natural); } else if (rule === 'exact') { h = sp.line; base = h * (asc / (asc + desc || 1)); } else { h = Math.max(natural, sp.line); base = asc + (h - natural); }
    }
    // alignment: for RTL paragraphs "left"/"right" swap (they mean start/end)
    let al = jc || 'left'; if (al === 'start') al = rtl ? 'right' : 'left'; if (al === 'end') al = rtl ? 'left' : 'right'; if (rtl && (al === 'left' || al === 'right') && !jc) al = 'right'; else if (rtl && jc === 'left') al = 'right'; else if (rtl && jc === 'right') al = 'left';
    const hasTab = content.some((a) => a.k === 'tab'); let shift = 0, extraPerSpace = 0;
    const contentW = end - leftBound;
    if (rtl && al === 'right' && !content.some((a) => a.k === 'tab')) shift = rightBound - end; // start at the right edge
    else if (al === 'center') shift = (rightBound - leftBound - contentW) / 2; else if (al === 'right') shift = rightBound - end;
    else if ((al === 'both' || al === 'distribute') && !endsPara && !hasTab) { const spaces = content.filter((a) => a.k === 'space').length; if (spaces) extraPerSpace = Math.max(0, rightBound - end) / spaces; }
    // visual order (bidi) — reorder atoms then re-place sequentially
    let ordered = content; const anyRtl = content.some((a) => a.level > 0);
    if (anyRtl) {
      ordered = reorder(content); let x = leftBound; const baseShiftRtl = rtl;
      for (const a of ordered) { a.x = x; x += (a.k === 'space' ? a.w + extraPerSpace : a.w) || 0; }
      end = x; if (baseShiftRtl && al === 'right') shift = rightBound - end; else if (al === 'center') shift = (rightBound - leftBound - (end - leftBound)) / 2; else if (al === 'right') shift = rightBound - end; else shift = 0;
    } else if (extraPerSpace) { let x = leftBound; for (const a of content) { a.x = x; x += (a.k === 'space' ? a.w + extraPerSpace : a.w) || 0; } }
    const out = [];
    for (const a of ordered) {
      const x = a.x + (shift > 0 || al === 'center' || al === 'right' ? shift : 0);
      if (a.k === 'word') { let sx = x; for (const s of a.segs) { out.push({ type: 'text', x: sx, w: s.w, text: s.text, face: s.face, size: a.st.size, color: a.st.color, u: a.st.u, strike: a.st.strike, hl: a.st.hl, shd: a.st.shd, shift: a.st.shift, link: a.link, spacing: a.st.spacing }); sx += s.w; } }
      else if (a.k === 'space') { if (a.st.u || a.st.strike || a.st.hl || a.st.shd) out.push({ type: 'blank', x, w: a.w + extraPerSpace, size: a.st.size, color: a.st.color, u: a.st.u, strike: a.st.strike, hl: a.st.hl, shd: a.st.shd, shift: a.st.shift, face: a.face }); }
      else if (a.k === 'tab') { if (a.leader && a.leader !== 'none' && a.w > 2) { const { face } = fm.primary(a.st.font, a.st.b, a.st.i); out.push({ type: 'leader', x, w: a.w, ch: { dot: '.', hyphen: '-', underscore: '_', middleDot: '·' }[a.leader] || '.', face, size: a.st.size, color: a.st.color }); } }
      else if (a.k === 'img') out.push({ type: 'img', x, w: a.w, h: a.h, img: a.img, crop: a.crop });
    }
    void isLastLine; void hadBr; void first;
    return { h, base, atoms: out, x0: L, align: al };
  }

  // ---------------- tables ----------------
  function layoutTable(t, width, fields) {
    const tbl = t.tbl, grid = t.grid.slice();
    // autofit tables: the preferred cell widths (tcW) win over a stale tblGrid (python-docx, some generators)
    if (tbl.layout !== 'fixed') {
      for (const row of t.rows) {
        const cs = row.cells.filter((c) => !c.skip); if (!cs.length || !cs.every((c) => c.fmt?.w?.type === 'dxa' && c.fmt.w.v > 0 || c.pr?.w?.type === 'dxa' && c.pr.w.v > 0)) continue;
        const cand = new Array(grid.length).fill(null); let ok = true;
        for (const c of cs) { const w = (c.pr?.w?.v ?? c.fmt?.w?.v) / 20; if (c.span === 1) cand[c.gi] = w; else for (let q = 0; q < c.span; q++) cand[c.gi + q] = w / c.span; }
        if (cand.some((v) => v == null)) ok = false;
        if (ok) { const sum = cand.reduce((a, b) => a + b, 0), gs = grid.reduce((a, b) => a + b, 0); if (Math.abs(sum - gs) > 2 || cand.some((v, q) => Math.abs(v - grid[q]) > 1)) for (let q = 0; q < grid.length; q++) grid[q] = cand[q]; break; }
      }
    }
    const total = grid.reduce((a, b) => a + b, 0);
    let target = total;
    if (tbl.w && tbl.w.type === 'pct' && tbl.w.v) target = width * tbl.w.v / 5000; else if (tbl.w && tbl.w.type === 'dxa' && tbl.w.v) target = tbl.w.v / 20;
    const indent = tbl.ind || 0, avail = width - Math.max(0, indent);
    let k = total > 0 && Math.abs(target - total) > 1 && (tbl.layout !== 'fixed' || tbl.w?.type === 'pct') ? target / total : 1; if (total * k > avail + 0.5) k = avail / total;
    const gw = grid.map((g) => g * k), tw0 = gw.reduce((a, b) => a + b, 0);
    let off = indent; if (tbl.jc === 'center') off = (width - tw0) / 2; else if (tbl.jc === 'right' || tbl.jc === 'end') off = width - tw0;
    const x0 = [0]; for (const g of gw) x0.push(x0[x0.length - 1] + g);
    const defMar = { left: 5.4, right: 5.4, top: 0, bottom: 0, ...(tbl.mar || {}) };
    const nr = t.rows.length, tid = ++unitCounter, rowsOut = [];
    const edge = (c, side, ri, ci, ce) => {
      const own = c.fmt.borders?.[side] ?? c.condBorders?.[side]; if (own) return borderSpec(own);
      const tb = tbl.borders || {}; const outer = side === 'top' ? ri === 0 : side === 'bottom' ? ri + (c.rowSpan || 1) === nr : side === 'left' ? ci === 0 : ce === t.nc;
      const src = tb[outer ? side : (side === 'top' || side === 'bottom' ? 'insideH' : 'insideV')]; return borderSpec(src);
    };
    t.rows.forEach((row, ri) => {
      const cells = []; let rowH = row.minH || 0, needH = 0;
      for (const c of row.cells) {
        if (c.skip) continue; const w = gw.slice(c.gi, c.gi + c.span).reduce((a, b) => a + b, 0), mar = { ...defMar, ...(c.fmt.mar || {}) };
        const inner = Math.max(10, w - mar.left - mar.right), items = layoutBlocks(c.blocks, inner, fields, { noBefore: false }), ch = items.reduce((a, it) => a + it.h, 0) + mar.top + mar.bottom;
        const cell = { x: x0[c.gi], w, mar, items, contentH: ch, shd: c.fmt.shd || null, vAlign: c.fmt.vAlign || 'top', rowSpan: c.rowSpan, borders: { top: edge(c, 'top', ri, c.gi, c.gi + c.span), bottom: edge(c, 'bottom', ri, c.gi, c.gi + c.span), left: edge(c, 'left', ri, c.gi, c.gi + c.span), right: edge(c, 'right', ri, c.gi, c.gi + c.span) } };
        cells.push(cell); if (c.rowSpan === 1) needH = Math.max(needH, ch);
      }
      let h = row.hRule === 'exact' ? row.minH : Math.max(row.minH || 0, needH); if (!cells.length && !h) h = 12;
      rowsOut.push({ kind: 'row', h, cells, off, header: row.header, cantSplit: row.cantSplit || row.hRule === 'exact', tid, u: { id: ++unitCounter, keepNext: false, keepLines: false, table: tid }, ri, exact: row.hRule === 'exact' });
    });
    // row-span cells need enough total height
    t.rows.forEach((row, ri) => { rowsOut[ri].cells.forEach((cell) => { if (cell.rowSpan > 1) { let sum = 0; for (let r = ri; r < ri + cell.rowSpan && r < nr; r++) sum += rowsOut[r].h; if (cell.contentH > sum) rowsOut[Math.min(nr - 1, ri + cell.rowSpan - 1)].h += cell.contentH - sum; } }); });
    rowsOut.forEach((r, ri) => { r.cells.forEach((cell) => { if (cell.rowSpan > 1) { let sum = 0; for (let q = ri; q < ri + cell.rowSpan && q < nr; q++) sum += rowsOut[q].h; cell.spanH = sum; for (let q = ri; q < ri + cell.rowSpan - 1 && q < nr; q++) rowsOut[q].glue = true; } }); });
    return rowsOut;
  }

  // ---------------- blocks ----------------
  function layoutBlocks(blocks, width, fields, opts = {}) {
    const items = []; let prev = null;
    for (const b of blocks) {
      if (b.t === 'p') {
        const r = layoutParagraph(b, width, fields, opts);
        if (prev && prev.unit.contextual && r.unit.contextual && prev.unit.style === r.unit.style) { const pa = [...prev.items].reverse().find((i) => i.sp === 'a'); if (pa) pa.h = 0; const rb = r.items.find((i) => i.sp === 'b'); if (rb) rb.h = 0; }
        items.push(...r.items); prev = r;
      } else if (b.t === 'tbl') { items.push(...layoutTable(b, width, fields)); prev = null; }
    }
    return items;
  }
  return { layoutBlocks, layoutParagraph, layoutTable };
}
export { merge as _merge, isSpace, isRtlCp };
