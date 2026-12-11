export const SECURITY = { 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'same-origin' };
export const json = (data, status = 200, extra = {}) => new Response(JSON.stringify(data), { status, headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex, nofollow', ...SECURITY, ...extra } });
export const errorJson = (status, error, details, extra) => json({ error, ...(details ? { details } : {}) }, status, extra);
export async function readJson(request, max = 1_500_000) {
  const len = Number(request.headers.get('Content-Length') || 0); if (len > max) return { error: 'Request body is too large' };
  if (!/^application\/json\b/i.test(request.headers.get('Content-Type') || '')) return { error: 'Content-Type must be application/json' };
  try { const t = await request.text(); if (t.length > max) return { error: 'Request body is too large' }; return { value: JSON.parse(t) }; } catch { return { error: 'Body is not valid JSON' }; }
}
export const intParam = (v, d, min = 1, max = 1000) => { const n = parseInt(v, 10); return Number.isFinite(n) ? Math.min(Math.max(n, min), max) : d; };
