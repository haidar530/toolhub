import { ok } from './harness.js';
// Create an image in the page and return its bytes. kind: 'noise' | 'halves' | 'redsquare' | 'flat'
export async function mk(page, { w = 400, h = 300, type = 'image/jpeg', kind = 'noise', alpha = false, q = 0.95 } = {}) {
  const b64 = await page.evaluate(async ({ w, h, type, kind, alpha, q }) => {
    const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d');
    if (kind === 'noise') { const id = g.createImageData(w, h); let s = 12345; for (let i = 0; i < id.data.length; i += 4) { s = (s * 1103515245 + 12345) & 0x7fffffff; const v = s >> 16; id.data[i] = (v & 255); id.data[i + 1] = ((v >> 3) + (i >> 8)) & 255; id.data[i + 2] = (v * 7) & 255; id.data[i + 3] = alpha ? 200 : 255; } g.putImageData(id, 0, 0); }
    else if (kind === 'halves') { g.fillStyle = '#ff0000'; g.fillRect(0, 0, w / 2, h); g.fillStyle = '#0000ff'; g.fillRect(w / 2, 0, w / 2, h); }
    else if (kind === 'redsquare') { if (!alpha) { g.fillStyle = '#ffffff'; g.fillRect(0, 0, w, h); } g.fillStyle = '#ff0000'; g.fillRect(w / 4, h / 4, w / 2, h / 2); }
    else { g.fillStyle = '#336699'; g.fillRect(0, 0, w, h); }
    const blob = await new Promise((r) => c.toBlob(r, type, q)); const buf = new Uint8Array(await blob.arrayBuffer()); let s2 = ''; for (let i = 0; i < buf.length; i += 0x8000) s2 += String.fromCharCode(...buf.subarray(i, i + 0x8000)); return btoa(s2);
  }, { w, h, type, kind, alpha, q });
  return Buffer.from(b64, 'base64');
}
export const ext = (type) => ({ 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' }[type]);
export async function put(page, buf, name, mimeType) { await page.locator('#tool-root input[type=file]').first().setInputFiles({ name, mimeType, buffer: buf }); }
export async function settle(page, n = 1) {
  await page.waitForFunction((n) => { const rows = [...document.querySelectorAll('#tool-root .file-row')]; return rows.length >= n && rows.every((r) => !r.innerText.includes('processing…')); }, n, { timeout: 30000 });
  await page.waitForTimeout(450); // debounce window
  await page.waitForFunction(() => ![...document.querySelectorAll('#tool-root .file-row')].some((r) => r.innerText.includes('processing…')), null, { timeout: 30000 });
}
// Decode a downloaded image in the browser: size and sampled pixels.
export async function probe(page, buf, mime, points = []) {
  return page.evaluate(async ({ b64, mime, points }) => {
    const bin = atob(b64), u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i);
    const bmp = await createImageBitmap(new Blob([u], { type: mime })); const c = document.createElement('canvas'); c.width = bmp.width; c.height = bmp.height; const g = c.getContext('2d'); g.drawImage(bmp, 0, 0);
    return { width: bmp.width, height: bmp.height, px: points.map(([x, y]) => [...g.getImageData(Math.min(x, bmp.width - 1), Math.min(y, bmp.height - 1), 1, 1).data]) };
  }, { b64: buf.toString('base64'), mime, points });
}
export const near = (a, b, tol = 12) => a.every((v, i) => Math.abs(v - b[i]) <= tol);
export const expectPx = (px, want, msg) => ok(near(px, want), `${msg}: pixel ${JSON.stringify(px)} vs ${JSON.stringify(want)}`);

// Count pixels in a rect that differ from `rgb` by more than tol (decoded in the browser).
export async function countDiff(page, buf, mime, rect, rgb, tol = 24) {
  return page.evaluate(async ({ b64, mime, rect, rgb, tol }) => {
    const bin = atob(b64), u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i);
    const bmp = await createImageBitmap(new Blob([u], { type: mime })); const c = document.createElement('canvas'); c.width = bmp.width; c.height = bmp.height; const g = c.getContext('2d'); g.drawImage(bmp, 0, 0);
    const x0 = Math.max(0, rect[0]), y0 = Math.max(0, rect[1]), w = Math.min(rect[2], bmp.width - x0), hh = Math.min(rect[3], bmp.height - y0), d = g.getImageData(x0, y0, w, hh).data; let n = 0;
    for (let i = 0; i < d.length; i += 4) if (Math.abs(d[i] - rgb[0]) > tol || Math.abs(d[i + 1] - rgb[1]) > tol || Math.abs(d[i + 2] - rgb[2]) > tol) n++; return n;
  }, { b64: buf.toString('base64'), mime, rect, rgb, tol });
}
