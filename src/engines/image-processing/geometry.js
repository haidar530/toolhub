// Pure geometry helpers for image tools (no DOM).
export const clampInt = (n, lo, hi) => Math.min(hi, Math.max(lo, Math.round(n)));

/** Scale (w,h) to fit inside (maxW,maxH) keeping aspect ratio. Never upscales unless allowUp. */
export function fitInside(w, h, maxW, maxH, allowUp = false) {
  if (!(w > 0 && h > 0)) throw new Error('Invalid image size');
  let s = Math.min(maxW ? maxW / w : Infinity, maxH ? maxH / h : Infinity);
  if (!isFinite(s)) s = 1;
  if (!allowUp) s = Math.min(1, s);
  return { width: Math.max(1, Math.round(w * s)), height: Math.max(1, Math.round(h * s)) };
}

/** Size from user fields. mode: 'px' | 'percent'. lock keeps aspect from the changed field. */
export function resolveSize(srcW, srcH, { mode = 'px', width, height, percent, lock = true }) {
  if (mode === 'percent') {
    if (!(percent > 0)) throw new Error('Enter a percentage above 0.');
    return { width: Math.max(1, Math.round(srcW * percent / 100)), height: Math.max(1, Math.round(srcH * percent / 100)) };
  }
  const w = Number(width) || 0, h = Number(height) || 0;
  if (!w && !h) throw new Error('Enter a width or a height.');
  if (lock) {
    if (w && !h) return { width: Math.round(w), height: Math.max(1, Math.round(w * srcH / srcW)) };
    if (h && !w) return { width: Math.max(1, Math.round(h * srcW / srcH)), height: Math.round(h) };
    const s = Math.min(w / srcW, h / srcH); return { width: Math.max(1, Math.round(srcW * s)), height: Math.max(1, Math.round(srcH * s)) };
  }
  return { width: Math.round(w || srcW), height: Math.round(h || srcH) };
}

/** Largest centred rect with a given aspect (w/h) inside (srcW,srcH). */
export function centeredCrop(srcW, srcH, aspect) {
  let w = srcW, h = Math.round(srcW / aspect);
  if (h > srcH) { h = srcH; w = Math.round(srcH * aspect); }
  return { x: Math.round((srcW - w) / 2), y: Math.round((srcH - h) / 2), width: w, height: h };
}

export function clampRect(r, srcW, srcH) {
  const x = clampInt(r.x, 0, srcW - 1), y = clampInt(r.y, 0, srcH - 1);
  return { x, y, width: clampInt(r.width, 1, srcW - x), height: clampInt(r.height, 1, srcH - y) };
}

/** Size after rotating by multiples of 90 degrees. */
export const rotatedSize = (w, h, deg) => (((deg % 180) + 180) % 180 === 90 ? { width: h, height: w } : { width: w, height: h });

/** Bounding box of a w×h rectangle rotated by an arbitrary angle. */
export function rotatedBounds(w, h, deg) {
  const r = (deg * Math.PI) / 180, c = Math.abs(Math.cos(r)), s = Math.abs(Math.sin(r));
  return { width: Math.max(1, Math.round(w * c + h * s)), height: Math.max(1, Math.round(w * s + h * c)) };
}

/** Passport/ID presets in millimetres (width × height). */
export const PHOTO_PRESETS = {
  'us-passport': { label: 'US passport / visa (51 × 51 mm, 2 × 2 in)', mm: [51, 51] },
  'eu-passport': { label: 'EU / UK / Schengen (35 × 45 mm)', mm: [35, 45] },
  'india-passport': { label: 'India passport (51 × 51 mm)', mm: [51, 51] },
  'china-visa': { label: 'China visa (33 × 48 mm)', mm: [33, 48] },
  'canada-passport': { label: 'Canada passport (50 × 70 mm)', mm: [50, 70] },
  'id-card': { label: 'Generic ID card (25 × 35 mm)', mm: [25, 35] },
};
export const mmToPx = (mm, dpi) => Math.round((mm / 25.4) * dpi);

/**
 * Find the highest encode quality (0.05..0.98) whose output is <= targetBytes.
 * encode(q) -> Promise<number> (byte size). Returns { quality, size, ok } where ok=false when even the lowest quality is too large.
 */
export async function searchQuality(encode, targetBytes, { lo = 0.05, hi = 0.98, steps = 9 } = {}) {
  const top = await encode(hi);
  if (top <= targetBytes) return { quality: hi, size: top, ok: true };
  const bottom = await encode(lo);
  if (bottom > targetBytes) return { quality: lo, size: bottom, ok: false };
  let best = { quality: lo, size: bottom };
  for (let i = 0; i < steps; i++) {
    const mid = (lo + hi) / 2, size = await encode(mid);
    if (size <= targetBytes) { best = { quality: mid, size }; lo = mid; } else hi = mid;
  }
  return { ...best, ok: true };
}
