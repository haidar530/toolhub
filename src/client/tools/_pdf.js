// pdf.js helpers (rendering / text). Loaded lazily by the tools that need it.
let lib;
export async function pdfjs() {
  if (!lib) { lib = await import('pdfjs-dist'); lib.GlobalWorkerOptions.workerSrc = new URL('/assets/vendor/pdf.worker.min.mjs', location.origin).href; }
  return lib;
}
export async function openPdfJs(bytes, { fontProps = false } = {}) {
  const { getDocument } = await pdfjs();
  try { const task = getDocument({ data: bytes.slice(), isEvalSupported: false, enableXfa: false, fontExtraProperties: fontProps }), doc = await task.promise; doc.release = () => task.destroy(); doc.destroy = doc.release; return doc; }
  catch (e) { if (e?.name === 'PasswordException') throw new Error('This PDF is password-protected. Remove the password first, then try again.'); throw new Error('This file could not be opened as a PDF. It may be damaged.'); }
}
const MAX_PIXELS = 36e6;
/** Render page n (1-based) to a canvas. scale 1 = 72 DPI; scale 2 ≈ 144 DPI. */
export async function renderPage(doc, n, scale = 1.5, { background = '#ffffff' } = {}) {
  const page = await doc.getPage(n); let vp = page.getViewport({ scale });
  if (vp.width * vp.height > MAX_PIXELS) { scale *= Math.sqrt(MAX_PIXELS / (vp.width * vp.height)); vp = page.getViewport({ scale }); }
  const c = document.createElement('canvas'); c.width = Math.max(1, Math.floor(vp.width)); c.height = Math.max(1, Math.floor(vp.height));
  const g = c.getContext('2d'); if (background) { g.fillStyle = background; g.fillRect(0, 0, c.width, c.height); }
  await page.render({ canvasContext: g, viewport: vp }).promise; page.cleanup(); const v1 = page.getViewport({ scale: 1 }); return { canvas: c, scale, width: v1.width, height: v1.height };
}

/** Raster images painted on a page: [{ png:Uint8Array, wPt, hPt, x, y }] (PDF points, y = bottom edge). Best effort; masks and tiny images are skipped. */
export async function extractPageImages(page, { max = 30, minPt = 24 } = {}) {
  const { OPS } = await pdfjs(), ol = await page.getOperatorList(), out = [], stack = []; let ctm = [1, 0, 0, 1, 0, 0];
  const mul = (m, n) => [m[0] * n[0] + m[2] * n[1], m[1] * n[0] + m[3] * n[1], m[0] * n[2] + m[2] * n[3], m[1] * n[2] + m[3] * n[3], m[0] * n[4] + m[2] * n[5] + m[4], m[1] * n[4] + m[3] * n[5] + m[5]];
  for (let i = 0; i < ol.fnArray.length && out.length < max; i++) {
    const fn = ol.fnArray[i], a = ol.argsArray[i];
    if (fn === OPS.save) stack.push(ctm.slice()); else if (fn === OPS.restore) ctm = stack.pop() || [1, 0, 0, 1, 0, 0]; else if (fn === OPS.transform) ctm = mul(ctm, a);
    else if (fn === OPS.paintImageXObject) {
      const wPt = Math.hypot(ctm[0], ctm[1]), hPt = Math.hypot(ctm[2], ctm[3]); if (wPt < minPt || hPt < minPt) continue;
      try {
        const img = await new Promise((res, rej) => { const t = setTimeout(() => rej(new Error('timeout')), 4000); page.objs.get(a[0], (o) => { clearTimeout(t); res(o); }); });
        if (!img) continue; const c = document.createElement('canvas'); c.width = img.width; c.height = img.height; const g = c.getContext('2d');
        if (img.bitmap) g.drawImage(img.bitmap, 0, 0); else if (img.data) { const px = img.kind === 3 || img.data.length === img.width * img.height * 4 ? img.data : null; if (!px) { const rgb = img.data, rgba = new Uint8ClampedArray(img.width * img.height * 4); if (rgb.length === img.width * img.height * 3) { for (let k = 0, j = 0; k < rgb.length; k += 3, j += 4) { rgba[j] = rgb[k]; rgba[j + 1] = rgb[k + 1]; rgba[j + 2] = rgb[k + 2]; rgba[j + 3] = 255; } } else continue; g.putImageData(new ImageData(rgba, img.width, img.height), 0, 0); } else g.putImageData(new ImageData(new Uint8ClampedArray(px), img.width, img.height), 0, 0); } else continue;
        const blob = await new Promise((r) => c.toBlob(r, 'image/png')); if (!blob) continue;
        out.push({ png: new Uint8Array(await blob.arrayBuffer()), wPt, hPt, x: ctm[4], y: ctm[5] });
      } catch { /* skip this image */ }
    }
  }
  return out;
}
