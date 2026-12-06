export function uuidv4(cryptoObj = globalThis.crypto) {
  if (cryptoObj.randomUUID) return cryptoObj.randomUUID();
  const b = cryptoObj.getRandomValues(new Uint8Array(16)); b[6] = (b[6] & 0x0f) | 0x40; b[8] = (b[8] & 0x3f) | 0x80;
  const h = [...b].map((x) => x.toString(16).padStart(2, '0')).join('');
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
}
export function generate(count, { uppercase = false, hyphens = true, braces = false } = {}) {
  count = Math.max(1, Math.min(1000, Math.floor(count) || 1));
  return Array.from({ length: count }, () => { let u = uuidv4(); if (!hyphens) u = u.replace(/-/g, ''); if (uppercase) u = u.toUpperCase(); return braces ? `{${u}}` : u; });
}
export const isUuid = (s) => /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(s);
