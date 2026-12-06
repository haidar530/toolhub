// Pure pixel operations on RGBA Uint8ClampedArray data (browser ImageData compatible).
/** Separable box blur, `passes` times (3 passes ≈ gaussian). Operates in place on the rect (default whole image). */
export function boxBlur(data, w, h, radius, { rect = { x: 0, y: 0, width: w, height: h }, passes = 3 } = {}) {
  radius = Math.round(radius); if (radius < 1) return data;
  const { x: rx, y: ry, width: rw, height: rh } = rect, n = rw * rh, buf = new Float32Array(n * 4), tmp = new Float32Array(n * 4);
  for (let y = 0; y < rh; y++) for (let x = 0; x < rw; x++) { const s = ((ry + y) * w + rx + x) * 4, d = (y * rw + x) * 4; buf[d] = data[s]; buf[d + 1] = data[s + 1]; buf[d + 2] = data[s + 2]; buf[d + 3] = data[s + 3]; }
  for (let p = 0; p < passes; p++) { pass(buf, tmp, rw, rh, radius, true); pass(tmp, buf, rw, rh, radius, false); }
  for (let y = 0; y < rh; y++) for (let x = 0; x < rw; x++) { const d = ((ry + y) * w + rx + x) * 4, s = (y * rw + x) * 4; data[d] = buf[s]; data[d + 1] = buf[s + 1]; data[d + 2] = buf[s + 2]; data[d + 3] = buf[s + 3]; }
  return data;
}
function pass(src, dst, w, h, r, horiz) {
  const len = horiz ? w : h, lines = horiz ? h : w, stride = horiz ? 4 : w * 4, lineStride = horiz ? w * 4 : 4, win = 2 * r + 1;
  for (let l = 0; l < lines; l++) {
    const base = l * lineStride; let a0 = 0, a1 = 0, a2 = 0, a3 = 0;
    const at = (i) => base + Math.min(len - 1, Math.max(0, i)) * stride; // edge clamp
    for (let i = -r; i <= r; i++) { const o = at(i); a0 += src[o]; a1 += src[o + 1]; a2 += src[o + 2]; a3 += src[o + 3]; }
    for (let i = 0; i < len; i++) {
      const d = base + i * stride; dst[d] = a0 / win; dst[d + 1] = a1 / win; dst[d + 2] = a2 / win; dst[d + 3] = a3 / win;
      const add = at(i + r + 1), rem = at(i - r); a0 += src[add] - src[rem]; a1 += src[add + 1] - src[rem + 1]; a2 += src[add + 2] - src[rem + 2]; a3 += src[add + 3] - src[rem + 3];
    }
  }
}
/** Mosaic/pixelate a rect with square blocks (block average). */
export function pixelate(data, w, h, block, rect = { x: 0, y: 0, width: w, height: h }) {
  block = Math.max(2, Math.round(block));
  for (let by = rect.y; by < rect.y + rect.height; by += block) for (let bx = rect.x; bx < rect.x + rect.width; bx += block) {
    const x1 = Math.min(bx + block, rect.x + rect.width), y1 = Math.min(by + block, rect.y + rect.height); let r = 0, g = 0, b = 0, a = 0, c = 0;
    for (let y = by; y < y1; y++) for (let x = bx; x < x1; x++) { const i = (y * w + x) * 4; r += data[i]; g += data[i + 1]; b += data[i + 2]; a += data[i + 3]; c++; }
    r /= c; g /= c; b /= c; a /= c;
    for (let y = by; y < y1; y++) for (let x = bx; x < x1; x++) { const i = (y * w + x) * 4; data[i] = r; data[i + 1] = g; data[i + 2] = b; data[i + 3] = a; }
  }
  return data;
}
/** Composite onto a solid colour (removes transparency). */
export function flatten(data, { r, g, b }) {
  for (let i = 0; i < data.length; i += 4) { const a = data[i + 3] / 255; data[i] = data[i] * a + r * (1 - a); data[i + 1] = data[i + 1] * a + g * (1 - a); data[i + 2] = data[i + 2] * a + b * (1 - a); data[i + 3] = 255; }
  return data;
}
const dist = (r1, g1, b1, r2, g2, b2) => Math.sqrt((r1 - r2) ** 2 + (g1 - g2) ** 2 + (b1 - b2) ** 2);
/**
 * Replace a colour. `target` pixels within `tolerance` (0..441 euclidean RGB distance) become `to` (alpha=0 when to==null).
 * `feather` widens a soft edge of the same width so edges blend instead of showing a hard fringe.
 * contiguous=true only replaces regions connected to the image border (so a white shirt isn't removed with a white wall).
 */
export function replaceColor(data, w, h, target, tolerance, to, { feather = 0, contiguous = true } = {}) {
  const inRange = new Float32Array(w * h); // 0..1 weight
  for (let p = 0; p < w * h; p++) { const i = p * 4, d = dist(data[i], data[i + 1], data[i + 2], target.r, target.g, target.b); inRange[p] = d <= tolerance ? 1 : feather > 0 && d <= tolerance + feather ? 1 - (d - tolerance) / feather : 0; }
  let wgt = inRange;
  if (contiguous) {
    wgt = new Float32Array(w * h); const stack = [];
    const push = (x, y) => { const p = y * w + x; if (inRange[p] > 0 && !wgt[p]) { wgt[p] = inRange[p]; stack.push(p); } };
    for (let x = 0; x < w; x++) { push(x, 0); push(x, h - 1); } for (let y = 0; y < h; y++) { push(0, y); push(w - 1, y); }
    while (stack.length) { const p = stack.pop(), x = p % w, y = (p / w) | 0; if (x > 0) push(x - 1, y); if (x < w - 1) push(x + 1, y); if (y > 0) push(x, y - 1); if (y < h - 1) push(x, y + 1); }
  }
  let changed = 0;
  for (let p = 0; p < w * h; p++) {
    const k = wgt[p]; if (!k) continue; changed++; const i = p * 4;
    if (to == null) data[i + 3] = Math.round(data[i + 3] * (1 - k));
    else { data[i] = data[i] * (1 - k) + to.r * k; data[i + 1] = data[i + 1] * (1 - k) + to.g * k; data[i + 2] = data[i + 2] * (1 - k) + to.b * k; }
  }
  return changed;
}
/** Unsharp mask: out = src + amount * (src - blurred). */
export function unsharp(data, w, h, radius, amount) {
  const copy = new Uint8ClampedArray(data); boxBlur(copy, w, h, radius);
  for (let i = 0; i < data.length; i += 4) for (let c = 0; c < 3; c++) data[i + c] = data[i + c] + amount * (data[i + c] - copy[i + c]);
  return data;
}
export const hexToRgb = (hex) => { const m = /^#?([0-9a-f]{6})$/i.exec(hex); if (!m) throw new Error('Invalid colour'); const n = parseInt(m[1], 16); return { r: n >> 16, g: (n >> 8) & 255, b: n & 255 }; };
/** Most common colour among the four corners + edges (used to guess a solid background). */
export function guessBackground(data, w, h) {
  const counts = new Map(); const add = (x, y) => { const i = (y * w + x) * 4, k = ((data[i] >> 3) << 10) | ((data[i + 1] >> 3) << 5) | (data[i + 2] >> 3); const e = counts.get(k) || { n: 0, r: 0, g: 0, b: 0 }; e.n++; e.r += data[i]; e.g += data[i + 1]; e.b += data[i + 2]; counts.set(k, e); };
  const stepX = Math.max(1, (w / 50) | 0), stepY = Math.max(1, (h / 50) | 0);
  for (let x = 0; x < w; x += stepX) { add(x, 0); add(x, h - 1); } for (let y = 0; y < h; y += stepY) { add(0, y); add(w - 1, y); }
  let best = null; counts.forEach((e) => { if (!best || e.n > best.n) best = e; }); return { r: Math.round(best.r / best.n), g: Math.round(best.g / best.n), b: Math.round(best.b / best.n) };
}
