export function encode(text, { urlSafe = false, padding = true } = {}) {
  const bytes = new TextEncoder().encode(text); let bin = '';
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  let out = btoa(bin);
  if (urlSafe) out = out.replace(/\+/g, '-').replace(/\//g, '_');
  if (!padding) out = out.replace(/=+$/, '');
  return out;
}
export function decode(input) {
  let s = String(input).replace(/\s+/g, '');
  if (!s) throw new Error('Enter a Base64 string to decode.');
  s = s.replace(/-/g, '+').replace(/_/g, '/');
  if (!/^[A-Za-z0-9+/]*={0,2}$/.test(s)) throw new Error('Invalid Base64: it contains characters that are not allowed.');
  if (s.length % 4 === 1) throw new Error('Invalid Base64: the length is not valid.');
  s = s.padEnd(Math.ceil(s.length / 4) * 4, '=');
  let bin; try { bin = atob(s); } catch { throw new Error('Invalid Base64 string.'); }
  const bytes = Uint8Array.from(bin, (c) => c.charCodeAt(0));
  try { return new TextDecoder('utf-8', { fatal: true }).decode(bytes); } catch { throw new Error('The decoded bytes are not valid UTF-8 text (it may be binary data such as an image).'); }
}
