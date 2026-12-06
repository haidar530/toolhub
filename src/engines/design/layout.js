// Pure layout helpers for the watermark, collage, meme and favicon tools.
/** 9-grid anchor. position: 'top-left'..'bottom-right' | 'center'. Returns top-left of a w×h box inside W×H with margin m. */
export function anchorPosition(position, W, H, w, h, m = 0) {
  const [v, hz] = position === 'center' ? ['middle', 'center'] : position.split('-');
  const x = hz === 'left' ? m : hz === 'right' ? W - w - m : (W - w) / 2, y = v === 'top' ? m : v === 'bottom' ? H - h - m : (H - h) / 2;
  return { x: Math.round(x), y: Math.round(y) };
}
/** Tile positions for a repeating (diagonal) watermark: centres on a staggered grid covering W×H. */
export function tileCenters(W, H, stepX, stepY) {
  const pts = []; let row = 0; for (let y = -stepY; y < H + stepY; y += stepY, row++) for (let x = -stepX + (row % 2 ? stepX / 2 : 0); x < W + stepX; x += stepX) pts.push({ x, y }); return pts;
}
export const COLLAGE_LAYOUTS = {
  '2h': { label: '2 side by side', n: 2, rows: [[1, 1]] }, '2v': { label: '2 stacked', n: 2, rows: [[1], [1]] },
  '3h': { label: '3 in a row', n: 3, rows: [[1, 1, 1]] }, '3v': { label: '3 in a column', n: 3, rows: [[1], [1], [1]] },
  '1+2': { label: '1 big on top, 2 below', n: 3, rows: [[1], [1, 1]] }, '2+1': { label: '2 on top, 1 big below', n: 3, rows: [[1, 1], [1]] },
  '2x2': { label: '2 × 2 grid', n: 4, rows: [[1, 1], [1, 1]] }, '1+3': { label: '1 big, 3 below', n: 4, rows: [[1], [1, 1, 1]] },
  '3x2': { label: '3 × 2 grid', n: 6, rows: [[1, 1, 1], [1, 1, 1]] }, '2x3': { label: '2 × 3 grid', n: 6, rows: [[1, 1], [1, 1], [1, 1]] }, '3x3': { label: '3 × 3 grid', n: 9, rows: [[1, 1, 1], [1, 1, 1], [1, 1, 1]] },
};
/** Cell rectangles for a layout inside W×H with an outer margin and a gap between cells. Rows share height equally; cells in a row share width by weight. */
export function collageCells(layoutId, W, H, { gap = 0, margin = 0 } = {}) {
  const L = COLLAGE_LAYOUTS[layoutId]; if (!L) throw new Error('Unknown layout'); const innerW = W - 2 * margin, innerH = H - 2 * margin, rows = L.rows.length, rowH = (innerH - gap * (rows - 1)) / rows, cells = [];
  L.rows.forEach((row, r) => { const total = row.reduce((a, b) => a + b, 0), usable = innerW - gap * (row.length - 1); let x = margin; row.forEach((wgt) => { const w = (usable * wgt) / total; cells.push({ x: Math.round(x), y: Math.round(margin + r * (rowH + gap)), width: Math.round(w), height: Math.round(rowH) }); x += w + gap; }); });
  return cells;
}
/** Draw rectangle (sx,sy,sw,sh) of a source image of size iw×ih that "covers" a cell of cw×ch, with optional focus 0..1. */
export function coverRect(iw, ih, cw, ch, focusX = 0.5, focusY = 0.5) {
  const s = Math.max(cw / iw, ch / ih), sw = cw / s, sh = ch / s; return { sx: (iw - sw) * focusX, sy: (ih - sh) * focusY, sw, sh };
}
/** Word-wrap text with a measure(text)->width callback. Returns lines; very long words are broken. */
export function wrapLines(text, maxWidth, measure) {
  const lines = [];
  for (const para of String(text).split('\n')) {
    const words = para.split(/\s+/).filter(Boolean); let line = '';
    if (!words.length) { lines.push(''); continue; }
    for (const word of words) {
      let w = word; const test = line ? `${line} ${w}` : w;
      if (measure(test) <= maxWidth) { line = test; continue; }
      if (line) { lines.push(line); line = ''; }
      while (measure(w) > maxWidth && w.length > 1) { let k = w.length - 1; while (k > 1 && measure(w.slice(0, k)) > maxWidth) k--; lines.push(w.slice(0, k)); w = w.slice(k); }
      line = w;
    }
    lines.push(line);
  }
  return lines;
}
/** Shrink a font size until all lines fit in maxWidth and maxHeight. fits(size)->{lines,height}. */
export function fitFontSize(start, min, fits) { let s = start; while (s > min) { const r = fits(s); if (r.ok) return s; s -= Math.max(1, Math.round(s * 0.06)); } return min; }
export const FAVICON_SIZES = [
  { name: 'favicon-16x16.png', size: 16 }, { name: 'favicon-32x32.png', size: 32 }, { name: 'favicon-48x48.png', size: 48 },
  { name: 'apple-touch-icon.png', size: 180 }, { name: 'android-chrome-192x192.png', size: 192 }, { name: 'android-chrome-512x512.png', size: 512 },
];
export function faviconSnippet({ appName = 'My site', themeColor = '#2563eb' } = {}) {
  return `<link rel="icon" href="/favicon.ico" sizes="48x48">\n<link rel="icon" type="image/png" sizes="32x32" href="/favicon-32x32.png">\n<link rel="icon" type="image/png" sizes="16x16" href="/favicon-16x16.png">\n<link rel="apple-touch-icon" href="/apple-touch-icon.png">\n<link rel="manifest" href="/site.webmanifest">\n<meta name="theme-color" content="${themeColor}">`;
}
export function webManifest({ name = 'My site', themeColor = '#2563eb', background = '#ffffff' } = {}) {
  return JSON.stringify({ name, short_name: name.slice(0, 12), icons: [{ src: '/android-chrome-192x192.png', sizes: '192x192', type: 'image/png' }, { src: '/android-chrome-512x512.png', sizes: '512x512', type: 'image/png' }], theme_color: themeColor, background_color: background, display: 'standalone' }, null, 2);
}
