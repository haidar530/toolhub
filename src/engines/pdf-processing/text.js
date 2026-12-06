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
    if (!cur || gap > prev.h * 1.9 || (big !== cur.big && l.text.length < 140)) { cur = { text: l.text, big, h: l.h }; blocks.push(cur); }
    else if (/[a-z]-$/.test(cur.text) && /^[a-z]/.test(l.text)) cur.text = cur.text.slice(0, -1) + l.text;
    else cur.text += ' ' + l.text;
    prev = l;
  }
  return blocks.map((b) => ({ text: b.text.replace(/\s+/g, ' ').trim(), heading: b.big && b.text.length < 140 }));
}
