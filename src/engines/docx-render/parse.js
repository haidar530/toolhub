// DOCX → document model. Reads the OOXML directly (styles, numbering, theme, sections, headers/footers, tables, images, fields)
// so that formatting survives; nothing here depends on layout. All lengths are converted to points.
import { unzipSync, strFromU8 } from 'fflate';
import { kids, kid, kidsNamed, attr, num, onoff, parseXml, descendants } from './xml.js';

const tw = (el, n) => num(el, n, 1 / 20); // twips → pt
const isPlain = (v) => v && typeof v === 'object' && !Array.isArray(v);
export function merge(a, b) {
  if (!b) return a; const o = { ...a };
  for (const k in b) {
    const v = b[k]; if (v === undefined) continue;
    if (k === 'tabs') { const m = new Map((o.tabs || []).map((t) => [t.pos, t])); for (const t of v) { if (t.val === 'clear') m.delete(t.pos); else m.set(t.pos, t); } o.tabs = [...m.values()].sort((x, y) => x.pos - y.pos); }
    else if (isPlain(v) && isPlain(o[k])) o[k] = { ...o[k], ...v }; else o[k] = v;
  }
  return o;
}

export function readPackage(bytes) {
  let files; try { files = unzipSync(bytes); } catch { throw new Error('This file is not a valid .docx package.'); }
  if (!files['word/document.xml']) throw new Error('This file does not contain a Word document (word/document.xml is missing).');
  const textCache = {}, relCache = {};
  const text = (p) => (files[p] ? (textCache[p] ??= strFromU8(files[p])) : null);
  const dirOf = (p) => p.slice(0, p.lastIndexOf('/') + 1);
  const resolve = (base, target) => { const parts = (target.startsWith('/') ? target.slice(1) : dirOf(base) + target).split('/'), out = []; for (const s of parts) { if (s === '..') out.pop(); else if (s !== '.') out.push(s); } return out.join('/'); };
  const rels = (part) => {
    if (relCache[part]) return relCache[part];
    const rp = `${dirOf(part)}_rels/${part.slice(part.lastIndexOf('/') + 1)}.rels`, map = {}, t = text(rp);
    if (t) for (const r of kids(parseXml(t).documentElement)) { const mode = attr(r, 'TargetMode'), target = attr(r, 'Target'); map[attr(r, 'Id')] = { type: attr(r, 'Type') || '', target: mode === 'External' ? target : resolve(part, target), external: mode === 'External' }; }
    return (relCache[part] = map);
  };
  return { files, text, rels };
}

const HIGHLIGHT = { yellow: 'FFFF00', green: '00FF00', cyan: '00FFFF', magenta: 'FF00FF', blue: '0000FF', red: 'FF0000', darkBlue: '000080', darkCyan: '008080', darkGreen: '008000', darkMagenta: '800080', darkRed: '800000', darkYellow: '808000', darkGray: '808080', lightGray: 'C0C0C0', black: '000000', white: 'FFFFFF' };
const SYMBOL = { F0B7: '•', F0A7: '▪', F0A8: '◻', F0D8: '➢', F0FC: '✓', F076: '❖', F0E0: '➔', F0B2: '◦', F06E: '■', F06F: '□', F0A1: '○', F0B6: '◆', F0FB: '✗', F0AB: '✦', F09F: '•' };

function parseTheme(pkg) {
  const t = { colors: {}, major: null, minor: null }, x = pkg.text('word/theme/theme1.xml'); if (!x) return t;
  const root = parseXml(x).documentElement, scheme = descendants(root, 'clrScheme')[0];
  for (const c of kids(scheme)) { const v = kids(c)[0]; t.colors[c.localName] = attr(v, 'val') && v.localName === 'srgbClr' ? attr(v, 'val') : attr(v, 'lastClr'); }
  const major = descendants(root, 'majorFont')[0], minor = descendants(root, 'minorFont')[0];
  t.major = attr(kid(major, 'latin'), 'typeface'); t.minor = attr(kid(minor, 'latin'), 'typeface');
  return t;
}
const THEME_COLOR = { text1: 'dk1', background1: 'lt1', text2: 'dk2', background2: 'lt2', accent1: 'accent1', accent2: 'accent2', accent3: 'accent3', accent4: 'accent4', accent5: 'accent5', accent6: 'accent6', hyperlink: 'hlink', followedHyperlink: 'folHlink', dark1: 'dk1', light1: 'lt1', dark2: 'dk2', light2: 'lt2' };

export function parseDocx(bytes, { report } = {}) {
  const pkg = readPackage(bytes), R = report || { notes: new Set(), counts: {} }, bump = (k, n = 1) => { R.counts[k] = (R.counts[k] || 0) + n; };
  const theme = parseTheme(pkg), docRels = pkg.rels('word/document.xml');
  const themeFont = (n) => (!n ? undefined : /major/i.test(n) ? theme.major : /minor/i.test(n) ? theme.minor : undefined);
  const colorVal = (el) => {
    const v = attr(el, 'val'), tc = attr(el, 'themeColor');
    if (v && v !== 'auto') return v.toUpperCase();
    if (tc && theme.colors[THEME_COLOR[tc] || tc]) return theme.colors[THEME_COLOR[tc] || tc].toUpperCase();
    return undefined;
  };

  // ---------- run / paragraph property parsing ----------
  const parseRPr = (el) => {
    const r = {}; if (!el) return r;
    for (const c of kids(el)) {
      switch (c.localName) {
        case 'rFonts': { const f = {}; const a = attr(c, 'ascii') || themeFont(attr(c, 'asciiTheme')), h = attr(c, 'hAnsi') || themeFont(attr(c, 'hAnsiTheme')), e = attr(c, 'eastAsia'), cs = attr(c, 'cs'); if (a) f.ascii = a; if (h) f.hAnsi = h; if (e) f.eastAsia = e; if (cs) f.cs = cs; r.font = f; break; }
        case 'b': r.b = onoff(c); break; case 'i': r.i = onoff(c); break;
        case 'strike': case 'dstrike': r.strike = onoff(c); break;
        case 'caps': r.caps = onoff(c); break; case 'smallCaps': r.smallCaps = onoff(c); break; case 'vanish': r.vanish = onoff(c); break;
        case 'color': r.color = colorVal(c) ?? (attr(c, 'val') === 'auto' ? 'auto' : undefined); break;
        case 'sz': r.sz = num(c, 'val', 0.5); break;
        case 'u': r.u = attr(c, 'val') !== 'none'; break;
        case 'highlight': { const h = HIGHLIGHT[attr(c, 'val')]; r.highlight = h || null; break; }
        case 'shd': { const f = attr(c, 'fill'); if (f && f !== 'auto') r.shd = f.toUpperCase(); break; }
        case 'vertAlign': r.va = attr(c, 'val'); break;
        case 'rtl': r.rtl = onoff(c); break;
        case 'rStyle': r.rStyle = attr(c, 'val'); break;
        case 'spacing': r.spacing = tw(c, 'val'); break;
        default: break;
      }
    }
    return r;
  };
  const border = (c) => { const v = attr(c, 'val'); return { val: v, sz: (num(c, 'sz') || 4) / 8, color: attr(c, 'color') && attr(c, 'color') !== 'auto' ? attr(c, 'color').toUpperCase() : (attr(c, 'themeColor') ? colorVal(c) : undefined), space: num(c, 'space') || 0 }; };
  const parseBorders = (el) => { const b = {}; for (const c of kids(el)) { const n = { start: 'left', end: 'right' }[c.localName] || c.localName; if (['top', 'bottom', 'left', 'right', 'insideH', 'insideV', 'between'].includes(n)) b[n] = border(c); } return b; };
  const parsePPr = (el) => {
    const p = {}; if (!el) return p;
    for (const c of kids(el)) {
      switch (c.localName) {
        case 'jc': p.jc = attr(c, 'val'); break;
        case 'ind': { const i = {}; const l = tw(c, 'left') ?? tw(c, 'start'), r = tw(c, 'right') ?? tw(c, 'end'), f = tw(c, 'firstLine'), h = tw(c, 'hanging'); if (l !== undefined) i.left = l; if (r !== undefined) i.right = r; if (f !== undefined) { i.first = f; } if (h !== undefined) i.first = -h; p.ind = i; break; }
        case 'spacing': { const s = {}; const b = tw(c, 'before'), a = tw(c, 'after'), line = num(c, 'line'), rule = attr(c, 'lineRule') || 'auto'; if (b !== undefined) s.before = b; if (a !== undefined) s.after = a; if (attr(c, 'beforeAutospacing') === '1') s.before = 14; if (attr(c, 'afterAutospacing') === '1') s.after = 14; if (line !== undefined) { s.line = rule === 'auto' ? line / 240 : line / 20; s.rule = rule; } p.spacing = s; break; }
        case 'keepNext': p.keepNext = onoff(c); break; case 'keepLines': p.keepLines = onoff(c); break; case 'pageBreakBefore': p.pageBreakBefore = onoff(c); break;
        case 'widowControl': p.widow = onoff(c); break; case 'contextualSpacing': p.contextual = onoff(c); break; case 'bidi': p.bidi = onoff(c); break;
        case 'numPr': p.numPr = { id: attr(kid(c, 'numId'), 'val'), lvl: Number(attr(kid(c, 'ilvl'), 'val') || 0) }; break;
        case 'pStyle': p.pStyle = attr(c, 'val'); break;
        case 'tabs': p.tabs = kidsNamed(c, 'tab').map((t) => ({ pos: tw(t, 'pos'), val: attr(t, 'val') || 'left', leader: attr(t, 'leader') })); break;
        case 'pBdr': p.pBdr = parseBorders(c); break;
        case 'shd': { const f = attr(c, 'fill'); if (f && f !== 'auto') p.shd = f.toUpperCase(); break; }
        case 'rPr': p.mark = parseRPr(c); break;
        default: break;
      }
    }
    return p;
  };

  // ---------- styles ----------
  const S = { byId: {}, defR: {}, defP: {}, defaultPara: null, defaultTable: null };
  const stylesXml = pkg.text('word/styles.xml');
  if (stylesXml) {
    const root = parseXml(stylesXml).documentElement, dd = kid(root, 'docDefaults');
    S.defR = parseRPr(kid(kid(dd, 'rPrDefault'), 'rPr')); S.defP = parsePPr(kid(kid(dd, 'pPrDefault'), 'pPr'));
    for (const s of kidsNamed(root, 'style')) {
      const st = { id: attr(s, 'styleId'), type: attr(s, 'type'), basedOn: attr(kid(s, 'basedOn'), 'val'), pPr: parsePPr(kid(s, 'pPr')), rPr: parseRPr(kid(s, 'rPr')), cond: {}, tblPr: {}, def: attr(s, 'default') === '1' };
      const tp = kid(s, 'tblPr'); if (tp) st.tblPr = parseTblPr(tp);
      const tcp = kid(s, 'tcPr'); if (tcp) st.tcPr = parseTcPr(tcp);
      for (const sp of kidsNamed(s, 'tblStylePr')) st.cond[attr(sp, 'type')] = { pPr: parsePPr(kid(sp, 'pPr')), rPr: parseRPr(kid(sp, 'rPr')), tcPr: parseTcPr(kid(sp, 'tcPr')), tblPr: parseTblPr(kid(sp, 'tblPr')) };
      S.byId[st.id] = st; if (st.def && st.type === 'paragraph') S.defaultPara = st.id; if (st.def && st.type === 'table') S.defaultTable = st.id;
    }
  }
  const chain = (id) => { const out = [], seen = new Set(); while (id && S.byId[id] && !seen.has(id)) { seen.add(id); out.unshift(S.byId[id]); id = S.byId[id].basedOn; } return out; };
  const styleP = (id) => chain(id).reduce((a, s) => merge(a, s.pPr), {}), styleR = (id) => chain(id).reduce((a, s) => merge(a, s.rPr), {});

  // ---------- numbering ----------
  const NUM = { abs: {}, nums: {} };
  const numXml = pkg.text('word/numbering.xml');
  if (numXml) {
    const root = parseXml(numXml).documentElement;
    for (const a of kidsNamed(root, 'abstractNum')) { const lv = {}; for (const l of kidsNamed(a, 'lvl')) lv[Number(attr(l, 'ilvl'))] = { start: num(kid(l, 'start'), 'val') ?? 1, fmt: attr(kid(l, 'numFmt'), 'val') || 'decimal', text: attr(kid(l, 'lvlText'), 'val') ?? '', pPr: parsePPr(kid(l, 'pPr')), rPr: parseRPr(kid(l, 'rPr')), suff: attr(kid(l, 'suff'), 'val') || 'tab', pStyle: attr(kid(l, 'pStyle'), 'val') }; NUM.abs[attr(a, 'abstractNumId')] = lv; }
    for (const n of kidsNamed(root, 'num')) { const ov = {}; for (const o of kidsNamed(n, 'lvlOverride')) { const so = kid(o, 'startOverride'); if (so) ov[Number(attr(o, 'ilvl'))] = num(so, 'val'); } NUM.nums[attr(n, 'numId')] = { abs: attr(kid(n, 'abstractNumId'), 'val'), ov }; }
  }
  const counters = {};
  const roman = (n, up) => { const t = [[1000, 'm'], [900, 'cm'], [500, 'd'], [400, 'cd'], [100, 'c'], [90, 'xc'], [50, 'l'], [40, 'xl'], [10, 'x'], [9, 'ix'], [5, 'v'], [4, 'iv'], [1, 'i']]; let s = ''; for (const [v, r] of t) while (n >= v) { s += r; n -= v; } return up ? s.toUpperCase() : s; };
  const letters = (n, up) => { let s = ''; while (n > 0) { n--; s = String.fromCharCode(97 + (n % 26)) + s; n = Math.floor(n / 26); } return up ? s.toUpperCase() : s; };
  const fmtNum = (n, f) => ({ decimal: String(n), decimalZero: String(n).padStart(2, '0'), lowerLetter: letters(n, false), upperLetter: letters(n, true), lowerRoman: roman(n, false), upperRoman: roman(n, true), ordinal: n + (['th', 'st', 'nd', 'rd'][(n % 100 > 10 && n % 100 < 14) ? 0 : Math.min(n % 10, 4) % 4] || 'th'), none: '' }[f] ?? String(n));
  const mapBullet = (text, rPr) => {
    if (!text) return '•'; const out = [...text].map((ch) => { const code = ch.codePointAt(0).toString(16).toUpperCase().padStart(4, '0'); if (SYMBOL[code]) return SYMBOL[code]; if (ch === 'o' && /courier/i.test(rPr.font?.ascii || '')) return '◦'; if (code >= 'F000' && code <= 'F0FF') return '•'; return ch; });
    return out.join('');
  };
  function numberLabel(numPr) {
    if (!numPr || !numPr.id || numPr.id === '0') return null; const inst = NUM.nums[numPr.id]; if (!inst) return null; const lv = NUM.abs[inst.abs]; if (!lv || !lv[numPr.lvl]) return null;
    const c = (counters[numPr.id] ??= []), L = lv[numPr.lvl];
    if (c[numPr.lvl] === undefined) c[numPr.lvl] = inst.ov[numPr.lvl] ?? L.start; else c[numPr.lvl]++;
    for (let j = numPr.lvl + 1; j < 9; j++) c[j] = undefined;
    if (L.fmt === 'bullet') return { text: mapBullet(L.text, L.rPr), L, bullet: true };
    const text = L.text.replace(/%(\d)/g, (_, d) => { const i = Number(d) - 1, lf = lv[i]?.fmt || 'decimal'; return fmtNum(c[i] ?? lv[i]?.start ?? 1, lf); });
    return { text, L };
  }

  // ---------- tables ----------
  function parseTblPr(el) {
    const t = {}; if (!el) return t;
    for (const c of kids(el)) {
      switch (c.localName) {
        case 'tblStyle': t.style = attr(c, 'val'); break;
        case 'tblW': t.w = { type: attr(c, 'type'), v: num(c, 'w') }; break;
        case 'jc': t.jc = attr(c, 'val'); break;
        case 'tblInd': t.ind = tw(c, 'w'); break;
        case 'tblBorders': t.borders = parseBorders(c); break;
        case 'tblCellMar': { const m = {}; for (const s of kids(c)) { const n = { start: 'left', end: 'right' }[s.localName] || s.localName; m[n] = tw(s, 'w'); } t.mar = m; break; }
        case 'tblLayout': t.layout = attr(c, 'type'); break;
        case 'tblLook': { const val = parseInt(attr(c, 'val') || '0', 16); const flag = (n, bit) => { const a = attr(c, n); return a != null ? a === '1' || a === 'true' : !!(val & bit); }; t.look = { firstRow: flag('firstRow', 0x20), lastRow: flag('lastRow', 0x40), firstCol: flag('firstColumn', 0x80), lastCol: flag('lastColumn', 0x100), noHBand: flag('noHBand', 0x200), noVBand: flag('noVBand', 0x400) }; break; }
        default: break;
      }
    }
    return t;
  }
  function parseTcPr(el) {
    const t = {}; if (!el) return t;
    for (const c of kids(el)) {
      switch (c.localName) {
        case 'tcW': t.w = { type: attr(c, 'type'), v: num(c, 'w') }; break;
        case 'gridSpan': t.span = num(c, 'val'); break;
        case 'vMerge': t.vMerge = attr(c, 'val') || 'continue'; break;
        case 'tcBorders': t.borders = parseBorders(c); break;
        case 'shd': { const f = attr(c, 'fill'); if (f && f !== 'auto') t.shd = f.toUpperCase(); break; }
        case 'vAlign': t.vAlign = attr(c, 'val'); break;
        case 'tcMar': { const m = {}; for (const s of kids(c)) { const n = { start: 'left', end: 'right' }[s.localName] || s.localName; m[n] = tw(s, 'w'); } t.mar = m; break; }
        case 'noWrap': t.noWrap = true; break;
        default: break;
      }
    }
    return t;
  }
  const tblStyleChain = (id) => chain(id).filter((s) => s.type === 'table');
  function condLayers(styleId, look, ri, ci, nr, nc) {
    const layers = []; const ch = tblStyleChain(styleId); const L = look || { firstRow: true, noVBand: true };
    const order = ['wholeTable']; const rowBand = (ri - (L.firstRow ? 1 : 0)), isHdr = L.firstRow && ri === 0, isLast = L.lastRow && ri === nr - 1;
    if (!L.noHBand && !isHdr && !isLast) order.push(rowBand % 2 === 0 ? 'band1Horz' : 'band2Horz');
    if (!L.noVBand) order.push((ci - (L.firstCol ? 1 : 0)) % 2 === 0 ? 'band1Vert' : 'band2Vert');
    if (L.firstCol && ci === 0) order.push('firstCol'); if (L.lastCol && ci === nc - 1) order.push('lastCol');
    if (isHdr) order.push('firstRow'); if (isLast) order.push('lastRow');
    if (isHdr && L.firstCol && ci === 0) order.push('nwCell'); if (isHdr && L.lastCol && ci === nc - 1) order.push('neCell');
    for (const s of ch) for (const k of order) if (s.cond[k]) layers.push(s.cond[k]);
    return layers;
  }

  // ---------- images ----------
  const images = new Map(); // path → { mime, bytes }
  const regImage = (path) => { if (!path || images.has(path)) return path; const f = pkg.files[path]; if (!f) return null; const ext = path.split('.').pop().toLowerCase(); images.set(path, { bytes: f, mime: { png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', gif: 'image/gif', bmp: 'image/bmp', webp: 'image/webp', tif: 'image/tiff', tiff: 'image/tiff', emf: 'image/emf', wmf: 'image/wmf', svg: 'image/svg+xml' }[ext] || 'application/octet-stream' }); return path; };
  const emu = (v) => (v == null ? undefined : Number(v) / 12700);
  function parseDrawing(dr, ctx) {
    const wrapEl = kid(dr, 'anchor') ? 'anchor' : 'inline'; const host = kid(dr, 'anchor') || kid(dr, 'inline'); if (!host) return [];
    const ext = kid(host, 'extent'); let w = emu(attr(ext, 'cx')), h = emu(attr(ext, 'cy'));
    const blips = descendants(host, 'blip'), out = [];
    const txbx = descendants(host, 'txbxContent'); if (txbx.length) for (const tb of txbx) ctx.extra.push({ box: tb });
    if (!blips.length && !txbx.length) { bump('shapesSkipped'); R.notes.add('shapes'); }
    for (const b of blips) {
      const rid = attr(b, 'embed'), rel = ctx.rels[rid]; if (!rel) continue; const path = regImage(rel.target); if (!path) continue;
      const pic = b.parentElement, sr = kid(pic, 'srcRect'), crop = sr ? { l: (num(sr, 'l') || 0) / 1e5, t: (num(sr, 't') || 0) / 1e5, r: (num(sr, 'r') || 0) / 1e5, b: (num(sr, 'b') || 0) / 1e5 } : null;
      let bw = w, bh = h; if (blips.length > 1) { const xf = descendants(pic.parentElement || pic, 'ext')[0]; if (xf) { bw = emu(attr(xf, 'cx')); bh = emu(attr(xf, 'cy')); } }
      const img = { t: 'img', path, w: bw, h: bh, crop: crop && (crop.l || crop.t || crop.r || crop.b) ? crop : null };
      if (wrapEl === 'anchor') {
        const ph = kid(host, 'positionH'), pv = kid(host, 'positionV'), wrapKid = kids(host).find((k) => /^wrap/.test(k.localName));
        img.anchor = { behind: attr(host, 'behindDoc') === '1', wrap: wrapKid ? wrapKid.localName : 'wrapNone', relH: attr(ph, 'relativeFrom') || 'column', relV: attr(pv, 'relativeFrom') || 'paragraph', alignH: kid(ph, 'align') && kid(ph, 'align').textContent, alignV: kid(pv, 'align') && kid(pv, 'align').textContent, offH: emu(kid(ph, 'posOffset') && kid(ph, 'posOffset').textContent) || 0, offV: emu(kid(pv, 'posOffset') && kid(pv, 'posOffset').textContent) || 0 };
      }
      out.push(img);
    }
    return out;
  }
  function parsePict(pe, ctx) {
    const out = [];
    for (const im of descendants(pe, 'imagedata')) {
      const rel = ctx.rels[attr(im, 'id')]; if (!rel) continue; const path = regImage(rel.target); if (!path) continue;
      const style = attr(im.parentElement, 'style') || '', g = (k) => { const m = new RegExp(`(?:^|;)\\s*${k}:\\s*([\\d.]+)(pt|in|cm|mm|px)?`).exec(style); if (!m) return undefined; const v = Number(m[1]); return { pt: v, in: v * 72, cm: v * 28.3465, mm: v * 2.83465, px: v * 0.75 }[m[2] || 'pt']; };
      out.push({ t: 'img', path, w: g('width'), h: g('height') });
    }
    for (const tb of descendants(pe, 'txbxContent')) ctx.extra.push({ box: tb });
    if (!out.length && !descendants(pe, 'txbxContent').length) { bump('shapesSkipped'); R.notes.add('shapes'); }
    return out;
  }

  // ---------- paragraph content ----------
  const baseFor = (ctx, pStyleId) => ctx.layers.reduce((a, l) => merge(a, l.rPr), merge(S.defR, styleR(pStyleId || S.defaultPara)));
  function paraItems(pEl, ctx, base) {
    const items = [], fl = ctx.fld;
    const emitText = (text, rPr, link) => { if (text) items.push({ t: 'text', text, r: rPr, link: link || fl.link }); };
    const inField = () => fl.stack.length > 0 && fl.stack.some((f) => f.phase === 'instr' || f.suppress);
    const runItems = (r, link) => {
      const direct = parseRPr(kid(r, 'rPr')), rs = direct.rStyle ? styleR(direct.rStyle) : null; let eff = merge(base, rs); eff = merge(eff, direct);
      if (eff.vanish) return;
      const visit = (node) => {
        for (const c of kids(node)) {
          switch (c.localName) {
            case 'rPr': break;
            case 't': if (!inField()) emitText(c.textContent, eff, link); break;
            case 'tab': if (!inField()) items.push({ t: 'tab', r: eff }); break;
            case 'br': { if (inField()) break; const ty = attr(c, 'type'); items.push(ty === 'page' ? { t: 'pb' } : ty === 'column' ? { t: 'cb' } : { t: 'br', r: eff }); break; }
            case 'cr': if (!inField()) items.push({ t: 'br', r: eff }); break;
            case 'noBreakHyphen': emitText('‑', eff, link); break;
            case 'softHyphen': break;
            case 'sym': { const code = (attr(c, 'char') || '').toUpperCase().padStart(4, '0'); emitText(SYMBOL[code] || (code >= 'F000' ? '•' : String.fromCodePoint(parseInt(code, 16))), eff, link); break; }
            case 'instrText': { const top = fl.stack[fl.stack.length - 1]; if (top && top.phase === 'instr') top.instr += c.textContent; break; }
            case 'fldChar': {
              const ty = attr(c, 'fldCharType');
              if (ty === 'begin') fl.stack.push({ phase: 'instr', instr: '', suppress: false });
              else if (ty === 'separate') { const top = fl.stack[fl.stack.length - 1]; if (top) { top.phase = 'result'; fieldStart(top, eff); } }
              else if (ty === 'end') { const top = fl.stack.pop(); if (top && top.phase === 'instr') fieldStart(top, eff); if (top && top.link) fl.link = top.prevLink; }
              break;
            }
            case 'drawing': if (!inField()) for (const im of parseDrawing(c, ctx)) items.push({ ...im, r: eff }); break;
            case 'pict': case 'object': if (!inField()) for (const im of parsePict(c, ctx)) items.push({ ...im, r: eff }); break;
            case 'AlternateContent': { const ch = kid(c, 'Choice'), fb = kid(c, 'Fallback'); const hasContent = (n) => n && (descendants(n, 'drawing').length || descendants(n, 'pict').length || descendants(n, 'txbxContent').length); visit(hasContent(ch) ? ch : (fb || ch || c)); break; }
            case 'Choice': case 'Fallback': visit(c); break;
            case 'footnoteReference': case 'endnoteReference': { const id = attr(c, 'id'); if (!inField()) { ctx.notes.push(id); items.push({ t: 'text', text: String(ctx.notes.length), r: { ...eff, va: 'superscript' } }); } break; }
            case 'lastRenderedPageBreak': break;
            default: break;
          }
        }
      };
      visit(r);
    };
    const fieldStart = (f, eff) => {
      const ins = f.instr.trim(), name = (/^\s*([A-Z]+)/i.exec(ins) || [])[1]?.toUpperCase();
      if (name === 'PAGE' || name === 'NUMPAGES' || name === 'SECTIONPAGES') { items.push({ t: 'field', name: name === 'SECTIONPAGES' ? 'NUMPAGES' : name, r: eff }); f.suppress = true; }
      else if (name === 'HYPERLINK') { const m = /"([^"]+)"/.exec(ins); if (m) { f.prevLink = fl.link; f.link = m[1]; fl.link = m[1]; } }
    };
    const walk = (node, link) => {
      for (const c of kids(node)) {
        switch (c.localName) {
          case 'r': runItems(c, link); break;
          case 'hyperlink': { const rid = attr(c, 'id'), rel = rid && ctx.rels[rid]; walk(c, rel && rel.external ? rel.target : attr(c, 'anchor') ? '#' + attr(c, 'anchor') : link); break; }
          case 'fldSimple': { const f = { phase: 'result', instr: attr(c, 'instr') || '', suppress: false }; const nm = (/^\s*([A-Z]+)/i.exec(f.instr) || [])[1]?.toUpperCase(); if (nm === 'PAGE' || nm === 'NUMPAGES' || nm === 'SECTIONPAGES') { const rp = kid(kid(c, 'r'), 'rPr'); items.push({ t: 'field', name: nm === 'SECTIONPAGES' ? 'NUMPAGES' : nm, r: merge(base, parseRPr(rp)) }); } else walk(c, link); break; }
          case 'ins': case 'smartTag': case 'customXml': case 'moveTo': case 'bdo': case 'dir': walk(c, link); break;
          case 'sdt': { const sc = kid(c, 'sdtContent'); if (sc) walk(sc, link); break; }
          case 'sdtContent': walk(c, link); break;
          case 'AlternateContent': { const ch = kid(c, 'Choice'); walk(ch || c, link); break; }
          default: break;
        }
      }
    };
    walk(pEl, undefined); return items;
  }

  function parseParagraph(pEl, ctx) {
    const direct = parsePPr(kid(pEl, 'pPr')), styleId = direct.pStyle || S.defaultPara;
    let eff = ctx.layers.reduce((a, l) => merge(a, l.pPr), merge(S.defP, {}));
    eff = merge(eff, styleP(styleId)); const numPr = direct.numPr || eff.numPr;
    let label = null;
    if (numPr && numPr.id && numPr.id !== '0') { label = numberLabel(numPr); if (label) eff = merge(eff, label.L.pPr); }
    eff = merge(eff, direct);
    const base = baseFor(ctx, styleId), markR = merge(base, direct.mark || {});
    const items = paraItems(pEl, ctx, base);
    const p = { t: 'p', p: eff, mark: markR, base, items, label: label && label.text !== '' ? { text: label.text, r: merge(merge(markR, label.L.rPr), {}), suff: label.L.suff, bullet: !!label.bullet } : null };
    if (label && label.bullet && label.L.rPr.font) p.label.r = merge(p.label.r, { font: { ascii: label.L.rPr.font.ascii, hAnsi: label.L.rPr.font.hAnsi } });
    const sp = kid(kid(pEl, 'pPr'), 'sectPr'); if (sp) p.sectPr = sp;
    return p;
  }

  function parseBlocks(container, ctx) {
    const out = [];
    for (const c of kids(container)) {
      switch (c.localName) {
        case 'p': { const p = parseParagraph(c, ctx); out.push(p); while (ctx.extra.length) { const e = ctx.extra.shift(); if (e.box) { bump('textBoxes'); R.notes.add('textboxes'); out.push(...parseBlocks(e.box, ctx)); } } break; }
        case 'tbl': out.push(parseTable(c, ctx)); break;
        case 'sdt': { const sc = kid(c, 'sdtContent'); if (sc) out.push(...parseBlocks(sc, ctx)); break; }
        case 'customXml': case 'ins': case 'moveTo': out.push(...parseBlocks(c, ctx)); break;
        default: break;
      }
    }
    return out;
  }

  function parseTable(tEl, ctx) {
    const tp = parseTblPr(kid(tEl, 'tblPr')), styleId = tp.style || S.defaultTable, ch = tblStyleChain(styleId);
    const styleTbl = ch.reduce((a, s) => merge(a, s.tblPr), {}); const tbl = merge(styleTbl, tp);
    const grid = kidsNamed(kid(tEl, 'tblGrid'), 'gridCol').map((g) => tw(g, 'w') || 0);
    const trs = kidsNamed(tEl, 'tr'), nr = trs.length, rows = [];
    // pass 1: structure
    trs.forEach((tr) => {
      const trPr = kid(tr, 'trPr'), row = { cells: [], minH: 0, hRule: 'atLeast', cantSplit: false, header: false };
      if (trPr) { const th = kid(trPr, 'trHeight'); if (th) { row.minH = tw(th, 'val') || 0; row.hRule = attr(th, 'hRule') || 'atLeast'; } row.cantSplit = !!kid(trPr, 'cantSplit'); row.header = !!kid(trPr, 'tblHeader'); }
      let gi = 0;
      for (const tc of kidsNamed(tr, 'tc')) { const pr = parseTcPr(kid(tc, 'tcPr')); const span = pr.span || 1; row.cells.push({ el: tc, pr, gi, span }); gi += span; }
      rows.push(row);
    });
    const nc = Math.max(grid.length, ...rows.map((r) => r.cells.reduce((a, c) => a + c.span, 0)), 1);
    while (grid.length < nc) grid.push(grid.length ? grid[grid.length - 1] : 100);
    // vMerge → rowSpan
    rows.forEach((row, ri) => row.cells.forEach((c) => {
      c.rowSpan = 1; if (c.pr.vMerge === 'continue') { c.skip = true; return; }
      if (c.pr.vMerge === 'restart') for (let k = ri + 1; k < nr; k++) { const n = rows[k].cells.find((x) => x.gi === c.gi); if (n && n.pr.vMerge === 'continue') c.rowSpan++; else break; }
    }));
    // pass 2: content with style layers
    rows.forEach((row, ri) => row.cells.forEach((c) => {
      if (c.skip) return; const cond = condLayers(styleId, tp.look || styleTbl.look, ri, c.gi, nr, nc), tcStyle = ch.reduce((a, s) => merge(a, s.tcPr), {});
      let tcLayer = tcStyle; for (const l of cond) tcLayer = merge(tcLayer, l.tcPr); c.fmt = merge(tcLayer, c.pr);
      const cctx = { ...ctx, layers: [...ctx.layers, ...ch.map((s) => ({ rPr: s.rPr, pPr: s.pPr })), ...cond.map((l) => ({ rPr: l.rPr, pPr: l.pPr }))], extra: [] };
      c.blocks = parseBlocks(c.el, cctx); if (!c.blocks.length) c.blocks = [{ t: 'p', p: merge(S.defP, styleP(S.defaultPara)), mark: baseFor(ctx), base: baseFor(ctx), items: [] }];
      delete c.el;
    }));
    const condBorders = (ri, ci) => condLayers(styleId, tp.look || styleTbl.look, ri, ci, nr, nc).reduce((a, l) => merge(a, l.tcPr.borders ? { b: l.tcPr.borders } : {}), {}).b;
    rows.forEach((row, ri) => row.cells.forEach((c) => { if (!c.skip) c.condBorders = condBorders(ri, c.gi); }));
    return { t: 'tbl', tbl, grid, rows, nc };
  }

  // ---------- sections ----------
  const parseSect = (sp) => {
    const s = { w: 612, h: 792, orient: 'portrait', mar: { top: 72, right: 72, bottom: 72, left: 72, header: 36, footer: 36, gutter: 0 }, cols: { n: 1, space: 36, equal: true, list: [] }, type: 'nextPage', titlePg: false, pgStart: undefined, refs: [], vAlign: 'top', bidi: false };
    if (!sp) return s;
    for (const c of kids(sp)) {
      switch (c.localName) {
        case 'pgSz': s.w = tw(c, 'w') || s.w; s.h = tw(c, 'h') || s.h; s.orient = attr(c, 'orient') || 'portrait'; break;
        case 'pgMar': for (const k of ['top', 'right', 'bottom', 'left', 'header', 'footer', 'gutter']) { const v = tw(c, k); if (v !== undefined) s.mar[k] = v; } break;
        case 'cols': { s.cols.n = num(c, 'num') || 1; s.cols.space = tw(c, 'space') ?? 36; s.cols.equal = attr(c, 'equalWidth') !== '0'; s.cols.list = kidsNamed(c, 'col').map((x) => ({ w: tw(x, 'w'), space: tw(x, 'space') })); if (s.cols.list.length > 1) s.cols.n = s.cols.list.length; break; }
        case 'type': s.type = attr(c, 'val'); break; case 'titlePg': s.titlePg = onoff(c); break;
        case 'pgNumType': s.pgStart = num(c, 'start'); break;
        case 'vAlign': s.vAlign = attr(c, 'val'); break;
        case 'bidi': s.bidi = onoff(c); break;
        case 'pgBorders': R.notes.add('pageborders'); break;
        case 'headerReference': case 'footerReference': s.refs.push({ kind: c.localName === 'headerReference' ? 'header' : 'footer', type: attr(c, 'type') || 'default', rid: attr(c, 'id') }); break;
        default: break;
      }
    }
    return s;
  };

  // ---------- assemble ----------
  const settings = {}; const sx = pkg.text('word/settings.xml');
  if (sx) { const root = parseXml(sx).documentElement; settings.defaultTab = tw(kid(root, 'defaultTabStop'), 'val') || 36; settings.evenOdd = !!onoff(kid(root, 'evenAndOddHeaders')); settings.suppressSpBfAfterPgBrk = descendants(root, 'suppressSpBfAfterPgBrk').some((e) => onoff(e)); } else settings.defaultTab = 36;
  const newCtx = (rels) => ({ rels, layers: [], fld: { stack: [], link: undefined }, notes: [], extra: [] });
  const docX = parseXml(pkg.text('word/document.xml')).documentElement, body = kid(docX, 'body');
  const dctx = newCtx(docRels), sections = []; let cur = [];
  const closeSection = (sp) => { sections.push({ blocks: cur, props: parseSect(sp) }); cur = []; };
  for (const b of parseBlocks(body, dctx)) { cur.push(b); if (b.t === 'p' && b.sectPr) closeSection(b.sectPr); }
  const finalSp = kid(body, 'sectPr'); if (cur.length || !sections.length) closeSection(finalSp);
  else if (finalSp) { /* trailing sectPr after a section-ending paragraph: it describes an (empty) last section */ closeSection(finalSp); }
  // header/footer parts
  const parts = {}; const loadPart = (rid) => {
    const rel = docRels[rid]; if (!rel) return null; if (parts[rel.target]) return parts[rel.target];
    const x = pkg.text(rel.target); if (!x) return null; const root = parseXml(x).documentElement, pctx = newCtx(pkg.rels(rel.target));
    return (parts[rel.target] = parseBlocks(root, pctx));
  };
  let prev = {};
  for (const sec of sections) {
    const cur2 = { ...prev };
    for (const ref of sec.props.refs) { const blocks = loadPart(ref.rid); if (blocks) cur2[`${ref.kind}:${ref.type}`] = blocks; }
    sec.hf = cur2; prev = cur2;
  }
  // notes (footnotes/endnotes) → appended as a list at the end
  const noteBlocks = {}; for (const [path, tag] of [['word/footnotes.xml', 'footnote'], ['word/endnotes.xml', 'endnote']]) { const x = pkg.text(path); if (!x) continue; const root = parseXml(x).documentElement; for (const n of kidsNamed(root, tag)) { const id = attr(n, 'id'); if (Number(id) > 0) noteBlocks[id] = parseBlocks(n, newCtx(pkg.rels(path))); } }
  if (dctx.notes.length) {
    const last = sections[sections.length - 1], base = baseFor(dctx);
    last.blocks.push({ t: 'p', p: { spacing: { before: 18, after: 4 }, pBdr: { top: { val: 'single', sz: 0.5, color: '808080', space: 4 } } }, mark: base, base, items: [{ t: 'text', text: 'Notes', r: { ...base, b: true } }] });
    dctx.notes.forEach((id, i) => { const nb = noteBlocks[id]; if (!nb) return; const first = nb.find((b) => b.t === 'p'); if (first) first.items.unshift({ t: 'text', text: `${i + 1} `, r: { ...first.base, va: 'superscript' } }); last.blocks.push(...nb); });
    R.notes.add('footnotes');
  }
  return { sections, images, settings, S, theme, report: R, defaults: { r: S.defR, p: S.defP } };
}
