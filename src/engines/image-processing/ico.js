// Build a .ico file from PNG-encoded images (PNG-in-ICO is supported by all current OSes/browsers).
export function buildIco(images) {
  if (!images.length) throw new Error('No images');
  const header = 6 + images.length * 16;
  let total = header; images.forEach((i) => (total += i.bytes.length));
  const out = new Uint8Array(total), dv = new DataView(out.buffer);
  dv.setUint16(0, 0, true); dv.setUint16(2, 1, true); dv.setUint16(4, images.length, true);
  let off = header;
  images.forEach((img, k) => {
    const p = 6 + k * 16;
    out[p] = img.size >= 256 ? 0 : img.size; out[p + 1] = img.size >= 256 ? 0 : img.size; out[p + 2] = 0; out[p + 3] = 0;
    dv.setUint16(p + 4, 1, true); dv.setUint16(p + 6, 32, true); dv.setUint32(p + 8, img.bytes.length, true); dv.setUint32(p + 12, off, true);
    out.set(img.bytes, off); off += img.bytes.length;
  });
  return out;
}
export function readIcoDirectory(buf) {
  const dv = new DataView(buf.buffer, buf.byteOffset, buf.byteLength);
  if (dv.getUint16(0, true) !== 0 || dv.getUint16(2, true) !== 1) throw new Error('Not an ICO file');
  const n = dv.getUint16(4, true), out = [];
  for (let i = 0; i < n; i++) { const p = 6 + i * 16; out.push({ width: buf[p] || 256, height: buf[p + 1] || 256, bytes: dv.getUint32(p + 8, true), offset: dv.getUint32(p + 12, true) }); }
  return out;
}
