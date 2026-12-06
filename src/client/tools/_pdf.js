// pdf.js helpers (rendering / text). Loaded lazily by the tools that need it.
let lib;
export async function pdfjs() {
  if (!lib) { lib = await import('pdfjs-dist'); lib.GlobalWorkerOptions.workerSrc = new URL('/assets/vendor/pdf.worker.min.mjs', location.origin).href; }
  return lib;
}
export async function openPdfJs(bytes) {
  const { getDocument } = await pdfjs();
  try { const task = getDocument({ data: bytes.slice(), isEvalSupported: false, enableXfa: false }), doc = await task.promise; doc.release = () => task.destroy(); doc.destroy = doc.release; return doc; }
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
