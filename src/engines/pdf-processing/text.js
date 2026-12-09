// Turn pdf.js text items into lines and paragraphs. Pure; takes the `items` array of getTextContent().
/** items: [{ str, transform:[a,b,c,d,x,y], width, height }] */
export function itemsToLines(items) {
  const rows = [];
  for (const it of items) {
    if (!it.str || !it.transform) continue; const y = it.transform[5], x = it.transform[4], hgt = it.height || Math.abs(it.transform[3]) || 10;
    let row = rows.find((r) => Math.abs(r.y - y) <= Math.max(2, hgt * 0.4)); if (!row) { row = { y, h: hgt, items: [] }; rows.push(row); }
    row.items.push({ str: it.str, x, w: it.width || 0 }); row.h = Math.max(row.h, hgt);
  }
  rows.sort((a, b) => b.y - a.y);
  return rows.map((r) => {
    r.items.sort((a, b) => a.x - b.x); let out = '', end = null;
    for (const t of r.items) { if (end !== null) { const gap = t.x - end; if (gap > r.h * 0.18 && !out.endsWith(' ') && !t.str.startsWith(' ')) out += gap > r.h * 3 ? '    ' : ' '; } out += t.str; end = t.x + t.w; }
    return { y: r.y, h: r.h, text: out.replace(/\s+$/g, '') };
  }).filter((l) => l.text.trim());
}
/** Group lines into paragraphs: a larger vertical gap starts a new paragraph. */
export function linesToParagraphs(lines) {
  const paras = []; let cur = null, prev = null;
  for (const l of lines) {
    const gap = prev ? prev.y - l.y : 0;
    if (!cur || gap > prev.h * 1.9) { cur = { text: l.text }; paras.push(cur); }
    else if (/[a-z]-$/.test(cur.text) && /^[a-z]/.test(l.text)) cur.text = cur.text.slice(0, -1) + l.text; // de-hyphenate a word split across lines
    else cur.text += ' ' + l.text;
    prev = l;
  }
  return paras.map((p) => p.text.replace(/\s+/g, ' ').trim());
}
export const pageText = (items) => itemsToLines(items).map((l) => l.text).join('\n');

/** Like linesToParagraphs but flags headings: short paragraphs set noticeably larger than the median line height. */
export function linesToBlocks(lines) {
  if (!lines.length) return [];
  const hs = lines.map((l) => l.h).sort((a, b) => a - b), median = hs[Math.floor(hs.length / 2)] || 10, blocks = []; let cur = null, prev = null;
  for (const l of lines) {
    const gap = prev ? prev.y - l.y : 0, big = l.h >= median * 1.3;
    if (!cur || gap > prev.h * 1.9 || (big !== cur.big && l.text.length < 140)) { cur = { text: l.text, big, h: l.h, y: l.y }; blocks.push(cur); }
    else if (/[a-z]-$/.test(cur.text) && /^[a-z]/.test(l.text)) cur.text = cur.text.slice(0, -1) + l.text;
    else cur.text += ' ' + l.text;
    prev = l;
  }
  return blocks.map((b) => ({ text: b.text.replace(/\s+/g, ' ').trim(), heading: b.big && b.text.length < 140, y: b.y }));
}

/** Detect a two-column layout: an empty vertical gutter near the middle with plenty of text on both sides.
 *  Returns [items] for a single column, or [leftItems, rightItems] so each column is read top to bottom in turn. */
export function splitColumns(items, pageWidth) {
  const its = items.filter((i) => i.str && i.str.trim() && i.transform); if (its.length < 12 || !(pageWidth > 0)) return [items];
  const N = 200, cover = new Uint16Array(N);
  for (const i of its) { const a = Math.max(0, Math.floor((i.transform[4] / pageWidth) * N)), b = Math.min(N - 1, Math.floor(((i.transform[4] + (i.width || 0)) / pageWidth) * N)); for (let k = a; k <= b; k++) cover[k]++; }
  let best = null, run = 0;
  for (let k = Math.floor(N * 0.3); k <= Math.floor(N * 0.7); k++) { if (cover[k] === 0) { run++; if (!best || run > best.len) best = { end: k, len: run }; } else run = 0; }
  if (!best || best.len < 5) return [items];
  const mid = ((best.end - best.len + 1 + best.end + 1) / 2 / N) * pageWidth, left = [], right = [];
  for (const i of items) { if (!i.transform) { left.push(i); continue; } (i.transform[4] < mid ? left : right).push(i); }
  const cnt = (arr) => arr.filter((i) => i.str && i.str.trim()).length;
  return cnt(left) >= 6 && cnt(right) >= 6 ? [left, right] : [items];
}

// ---------- style-aware extraction (PDF → Word) ----------
/** 'ABCDEF+Calibri-BoldItalic' → { family:'Calibri', bold:true, italic:true } (names come from the PDF; Word substitutes if the font is missing) */
export function parseFontName(raw) {
  let n = String(raw || '').replace(/^[A-Z]{6}\+/, ''); const bold = /bold|black|heavy|semibold|demi/i.test(n), italic = /italic|oblique/i.test(n);
  n = n.replace(/[-,](bold|italic|oblique|regular|roman|bolditalic|boldoblique|semibold|medium|light)+.*$/i, '').replace(/(MT|PS)$/i, '').replace(/([a-z])([A-Z])/g, '$1 $2').replace(/[-_]/g, ' ').trim();
  const WORD = { Times: 'Times New Roman', 'Times Roman': 'Times New Roman', Helvetica: 'Arial', Courier: 'Courier New', Symbol: '', ZapfDingbats: '' }; if (n in WORD) n = WORD[n];
  return { family: n && !/^g d\d|^f\d|^g_/i.test(n) ? n : '', bold, italic };
}
/** like itemsToLines but keeps position and per-run style. fontInfo: (item) => { family, bold, italic } */
export function itemsToRichLines(items, fontInfo = () => ({})) {
  const rows = [];
  for (const it of items) {
    if (!it.str || !it.transform) continue; const y = it.transform[5], x = it.transform[4], size = Math.abs(it.transform[3]) || it.height || 10, hgt = it.height || size;
    let row = rows.find((r) => Math.abs(r.y - y) <= Math.max(2, hgt * 0.4)); if (!row) { row = { y, h: hgt, items: [] }; rows.push(row); }
    row.items.push({ str: it.str, x, w: it.width || 0, size, ...fontInfo(it) }); row.h = Math.max(row.h, hgt);
  }
  rows.sort((a, b) => b.y - a.y);
  return rows.map((r) => {
    r.items.sort((a, b) => a.x - b.x); const runs = []; let end = null;
    for (const t of r.items) {
      let s = t.str; if (end !== null) { const gap = t.x - end; if (gap > r.h * 0.18 && !/\s$/.test(runs.at(-1)?.text || '') && !s.startsWith(' ')) s = (gap > r.h * 3 ? '    ' : ' ') + s; }
      const last = runs.at(-1), size = Math.round(t.size * 2) / 2;
      if (last && last.bold === !!t.bold && last.italic === !!t.italic && last.size === size && last.family === (t.family || '')) last.text += s; else runs.push({ text: s, size, bold: !!t.bold, italic: !!t.italic, family: t.family || '' });
      end = t.x + t.w;
    }
    if (runs.length) runs.at(-1).text = runs.at(-1).text.replace(/\s+$/, '');
    const x0 = r.items[0].x, x1 = Math.max(...r.items.map((t) => t.x + t.w));
    return { y: r.y, h: r.h, x0, x1, runs, text: runs.map((u) => u.text).join('') };
  }).filter((l) => l.text.trim());
}
const BULLET = /^([•●○◦▪■□–—\uF000-\uF0FF-])\s*(?=\S)/, NUMBERED = /^(\d{1,3}[.)]|[a-z][.)])\s+/;
const mode = (arr, step = 3) => { const m = new Map(); for (const v of arr) { const k = Math.round(v / step) * step; m.set(k, (m.get(k) || 0) + 1); } let best = null; for (const [k, c] of m) if (!best || c > best[1]) best = [k, c]; return best ? best[0] : 0; };
/** Remove lines that repeat on most pages near the top/bottom edge (running headers/footers, page numbers).
 *  pagesLines: [{lines, h}] — returns { pages: lines without them, header: runs[]|null, footer: runs[]|null, pageNumber: boolean } */
export function stripRunning(pagesLines) {
  const n = pagesLines.length, out = { pages: pagesLines.map((p) => p.lines), header: null, footer: null, pageNumber: false }; if (n < 2) return out;
  const key = (t) => t.replace(/\d+/g, '#').trim(), edge = (pl, l) => (l.y > pl.h * 0.9 ? 'top' : l.y < pl.h * 0.1 ? 'bottom' : null), seen = new Map();
  pagesLines.forEach((pl, pi) => { const used = new Set(); for (const l of pl.lines) { const e = edge(pl, l); if (!e) continue; const k = e + '|' + key(l.text); if (used.has(k)) continue; used.add(k); const s = seen.get(k) || { n: 0, first: pi, line: l, nums: [] }; s.n++; s.nums.push(l.text.match(/\d+/g)); seen.set(k, s); } });
  const need = Math.max(2, Math.ceil(n * 0.6)), hit = new Map(); for (const [k, s] of seen) if (s.n >= need) hit.set(k, s);
  if (!hit.size) return out;
  out.pages = pagesLines.map((pl) => pl.lines.filter((l) => { const e = edge(pl, l); return !(e && hit.has(e + '|' + key(l.text))); }));
  for (const [k, s] of hit) { const kind = k.startsWith('top') ? 'header' : 'footer'; if (out[kind]) continue; out[kind] = s.line.runs; if (/^[a-z]+\|#$/.test(k)) out.pageNumber = true; if (s.line.text.includes('#') || /\d/.test(s.line.text)) out[kind + 'HasNumber'] = /\d/.test(s.line.text); }
  return out;
}
/** Lines (single column) → paragraph blocks with runs, alignment, indent, bullets. */
export function richBlocks(lines, pageW) {
  if (!lines.length) return [];
  const left = mode(lines.map((l) => l.x0)), right = mode(lines.map((l) => l.x1)), sizes = lines.map((l) => l.runs.reduce((a, r) => Math.max(a, r.size), 0)).sort((a, b) => a - b), median = sizes[Math.floor(sizes.length / 2)] || 11, mid = pageW / 2, blocks = []; let cur = null, prev = null;
  let pendingBullet = false;
  for (let l of lines) {
    if (BULLET.test(l.text) && !l.text.replace(BULLET, '').trim()) { pendingBullet = true; continue; } // marker on its own row: applies to the next line
    if (pendingBullet) { l = { ...l, text: '• ' + l.text, runs: [{ ...l.runs[0], text: '• ' + l.runs[0].text }, ...l.runs.slice(1)] }; pendingBullet = false; }
    const size = l.runs.reduce((a, r) => Math.max(a, r.size), 0), gap = prev ? prev.y - l.y : 0, bullet = BULLET.exec(l.text), numbered = !bullet && NUMBERED.exec(l.text), indented = l.x0 - left > 12;
    const center = Math.abs((l.x0 + l.x1) / 2 - mid) < 8 && l.x0 - left > 20, rightAl = Math.abs(l.x1 - right) < 4 && l.x0 - left > 0.3 * (right - left) && l.runs.length >= 1 && l.text.length < 60;
    const hasMark = !!(bullet || numbered), big = size >= median * 1.25, sizeChange = prev && Math.abs(size - prev.size) > 1.5 && !(size < prev.size * 0.8 && l.text.length < 15) && !(prev.size < size * 0.8 && prev.tiny);
    const newPara = !cur || gap > prev.h * 1.9 || hasMark || sizeChange || (center !== cur.center) || (rightAl !== cur.rightAl) || (prev && prev.single && (center || rightAl));
    if (newPara) { cur = { runs: [], x0: l.x0, y: l.y, size, big, center, rightAl, bullet: !!bullet, num: !!numbered, gapBefore: gap, lines: 0, single: true }; blocks.push(cur); }
    else { cur.single = false; const lr = cur.runs.at(-1); if (lr && /[a-z]-$/.test(lr.text) && /^[a-z]/.test(l.text)) lr.text = lr.text.slice(0, -1); else if (lr) lr.text += ' '; }
    let runs = l.runs.map((r) => ({ ...r })); if (bullet) runs[0].text = runs[0].text.slice(bullet[0].length);
    for (const r of runs) { const p = cur.runs.at(-1); if (p && p.bold === r.bold && p.italic === r.italic && p.size === r.size && p.family === r.family) p.text += r.text; else cur.runs.push(r); }
    cur.lines++; cur.x1 = l.x1; prev = { y: l.y, h: l.h, size: cur.size, tiny: size < cur.size * 0.8 && l.text.length < 15 }; prev.single = false;
  }
  const bodyW = right - left;
  return blocks.map((b, i) => { const text = b.runs.map((r) => r.text).join('').replace(/\s+/g, ' ').trim(); const bold = b.runs.every((r) => r.bold);
    return { runs: b.runs.filter((r) => r.text), text, y: b.y, size: b.size, heading: b.big && text.length < 140 && b.lines <= 3 || (bold && b.lines === 1 && text.length < 80 && !b.bullet && b.size >= median), align: b.center ? 'center' : b.rightAl ? 'right' : 'left', indent: !b.center && !b.rightAl && b.x0 - left > 12 ? Math.min(b.x0 - left, bodyW / 2) : 0, bullet: b.bullet, spaceBefore: i === 0 ? 0 : Math.max(0, Math.min(36, Math.round(b.gapBefore - b.size * 1.2))) }; });
}
