// Byte-level JPEG / PNG metadata parsing and stripping. No decoding, so image pixels are never re-compressed.
const u16 = (b, o) => (b[o] << 8) | b[o + 1];
const u32 = (b, o) => ((b[o] << 24) | (b[o + 1] << 16) | (b[o + 2] << 8) | b[o + 3]) >>> 0;
export const isJpeg = (b) => b.length > 3 && b[0] === 0xff && b[1] === 0xd8;
export const isPng = (b) => b.length > 8 && b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47;
const ascii = (b, s, e) => String.fromCharCode(...b.subarray(s, e));

export function jpegSegments(b) {
  if (!isJpeg(b)) throw new Error('Not a JPEG');
  const segs = []; let p = 2;
  while (p + 4 <= b.length) {
    if (b[p] !== 0xff) throw new Error('Corrupt JPEG segment');
    let m = b[p + 1]; while (m === 0xff) { p++; m = b[p + 1]; }
    if (m === 0xd9) { segs.push({ marker: m, start: p, end: p + 2 }); break; }
    if (m === 0xda) { segs.push({ marker: m, start: p, end: b.length, scan: true }); break; }
    if ((m >= 0xd0 && m <= 0xd7) || m === 0x01) { segs.push({ marker: m, start: p, end: p + 2 }); p += 2; continue; }
    const len = u16(b, p + 2); segs.push({ marker: m, start: p, end: p + 2 + len }); p += 2 + len;
  }
  return segs;
}

/** Read EXIF tags we care about from an APP1 Exif block. */
function readExif(b, s, e) {
  const t = s + 10; // after marker(2)+len(2)+"Exif\0\0"(6)
  const le = ascii(b, t, t + 2) === 'II';
  const r16 = (o) => (le ? b[o] | (b[o + 1] << 8) : (b[o] << 8) | b[o + 1]);
  const r32 = (o) => (le ? (b[o] | (b[o + 1] << 8) | (b[o + 2] << 16) | (b[o + 3] << 24)) >>> 0 : u32(b, o));
  const info = { tags: [], gps: false };
  const readIfd = (off, depth = 0) => {
    if (depth > 3 || t + off + 2 > e) return;
    const n = r16(t + off);
    for (let i = 0; i < n; i++) {
      const p = t + off + 2 + i * 12; if (p + 12 > e) break;
      const tag = r16(p), type = r16(p + 2), cnt = r32(p + 4);
      info.tags.push(tag);
      if (tag === 0x0112) info.orientation = r16(p + 8);
      if (tag === 0x8825) info.gps = true;
      if (tag === 0x010f || tag === 0x0110) { const sOff = cnt > 4 ? t + r32(p + 8) : p + 8; if (sOff + cnt <= e && type === 2) info[tag === 0x010f ? 'make' : 'model'] = ascii(b, sOff, sOff + cnt - 1); }
      if (tag === 0x0132) { const sOff = t + r32(p + 8); if (sOff + 19 <= e) info.dateTime = ascii(b, sOff, sOff + 19); }
      if (tag === 0xa002) info.pixelXDimension = r16(p + 8);
      if (tag === 0xa003) info.pixelYDimension = r16(p + 8);
      if (tag === 0x8769) readIfd(r32(p + 8), depth + 1);
    }
  };
  try { readIfd(r32(t + 4)); } catch { /* ignore malformed */ }
  return info;
}

/** Describe a JPEG's metadata and density. */
export function inspectJpeg(b) {
  const out = { format: 'JPEG', width: 0, height: 0, dpi: null, dpiSource: null, unit: null, exif: null, hasIcc: false, hasXmp: false, hasComment: false, hasIptc: false, segments: [] };
  for (const s of jpegSegments(b)) {
    const m = s.marker;
    if (m >= 0xc0 && m <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(m)) { out.height = u16(b, s.start + 5); out.width = u16(b, s.start + 7); }
    if (m === 0xe0 && ascii(b, s.start + 4, s.start + 8) === 'JFIF') {
      const unit = b[s.start + 11], x = u16(b, s.start + 12), y = u16(b, s.start + 14);
      out.jfif = { unit, x, y };
      if (unit === 1) { out.dpi = { x, y }; out.dpiSource = 'JFIF'; out.unit = 'dpi'; } else if (unit === 2) { out.dpi = { x: Math.round(x * 2.54), y: Math.round(y * 2.54) }; out.dpiSource = 'JFIF'; out.unit = 'dpcm'; } else { out.aspectOnly = true; }
    }
    if (m === 0xe1 && ascii(b, s.start + 4, s.start + 8) === 'Exif') {
      out.exif = readExif(b, s.start, s.end);
      const dv = out.exif; // XResolution in IFD0 is a rational; JFIF usually carries the same value
    }
    if (m === 0xe1 && ascii(b, s.start + 4, s.start + 33).startsWith('http://ns.adobe.com/xap')) out.hasXmp = true;
    if (m === 0xe2 && ascii(b, s.start + 4, s.start + 15) === 'ICC_PROFILE') out.hasIcc = true;
    if (m === 0xed) out.hasIptc = true;
    if (m === 0xfe) out.hasComment = true;
    out.segments.push(m.toString(16));
  }
  return out;
}

/** Remove metadata segments (EXIF, XMP, IPTC, comments, other APPn) but keep JFIF + ICC (colour) by default. */
export function stripJpeg(b, { keepIcc = true, keepOrientation = false } = {}) {
  const parts = [b.subarray(0, 2)]; let removed = 0;
  for (const s of jpegSegments(b)) {
    const m = s.marker, isApp = m >= 0xe0 && m <= 0xef;
    let drop = false;
    if (isApp) {
      const id = ascii(b, s.start + 4, s.start + 15);
      if (m === 0xe0) drop = !id.startsWith('JFIF');
      else if (m === 0xe2 && id.startsWith('ICC_PROFILE')) drop = !keepIcc;
      else drop = true;
    }
    if (m === 0xfe) drop = true;
    if (drop) { removed += s.end - s.start; continue; }
    parts.push(b.subarray(s.start, s.end));
  }
  if (keepOrientation) { /* orientation is applied by the caller by redrawing, not preserved here */ }
  return { bytes: concat(parts), removed };
}

/** Set JFIF density. Inserts a JFIF header if absent. */
export function setJpegDpi(b, dpi) {
  const segs = jpegSegments(b), first = segs[0];
  const jf = new Uint8Array([0xff, 0xe0, 0, 16, 0x4a, 0x46, 0x49, 0x46, 0, 1, 1, 1, dpi >> 8, dpi & 255, dpi >> 8, dpi & 255, 0, 0]);
  if (first && first.marker === 0xe0 && ascii(b, first.start + 4, first.start + 8) === 'JFIF') {
    const out = b.slice(); out[first.start + 11] = 1; out[first.start + 12] = dpi >> 8; out[first.start + 13] = dpi & 255; out[first.start + 14] = dpi >> 8; out[first.start + 15] = dpi & 255; return out;
  }
  return concat([b.subarray(0, 2), jf, b.subarray(2)]);
}

export function pngChunks(b) {
  if (!isPng(b)) throw new Error('Not a PNG');
  const out = []; let p = 8;
  while (p + 12 <= b.length) { const len = u32(b, p), type = ascii(b, p + 4, p + 8); out.push({ type, start: p, end: p + 12 + len, data: p + 8, len }); p += 12 + len; if (type === 'IEND') break; }
  return out;
}
export function inspectPng(b) {
  const out = { format: 'PNG', width: 0, height: 0, dpi: null, dpiSource: null, unit: null, chunks: [], hasText: false, hasExif: false, hasIcc: false };
  for (const c of pngChunks(b)) {
    out.chunks.push(c.type);
    if (c.type === 'IHDR') { out.width = u32(b, c.data); out.height = u32(b, c.data + 4); }
    if (c.type === 'pHYs') { const x = u32(b, c.data), y = u32(b, c.data + 4), unit = b[c.data + 8]; if (unit === 1) { out.dpi = { x: Math.round(x * 0.0254), y: Math.round(y * 0.0254) }; out.dpiSource = 'pHYs'; out.unit = 'ppm'; } else out.aspectOnly = true; }
    if (['tEXt', 'zTXt', 'iTXt'].includes(c.type)) out.hasText = true;
    if (c.type === 'eXIf') out.hasExif = true;
    if (c.type === 'iCCP') out.hasIcc = true;
  }
  return out;
}
const CRC = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
export function crc32(b) { let c = 0xffffffff; for (let i = 0; i < b.length; i++) c = CRC[(c ^ b[i]) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; }
function chunk(type, data) { const out = new Uint8Array(12 + data.length), dv = new DataView(out.buffer); dv.setUint32(0, data.length); for (let i = 0; i < 4; i++) out[4 + i] = type.charCodeAt(i); out.set(data, 8); dv.setUint32(8 + data.length, crc32(out.subarray(4, 8 + data.length))); return out; }
const KEEP_PNG = new Set(['IHDR', 'PLTE', 'IDAT', 'IEND', 'tRNS', 'gAMA', 'cHRM', 'sRGB', 'iCCP', 'sBIT', 'bKGD', 'acTL', 'fcTL', 'fdAT', 'pHYs']);
export function stripPng(b, { keepIcc = true } = {}) {
  const parts = [b.subarray(0, 8)]; let removed = 0;
  for (const c of pngChunks(b)) {
    const keep = KEEP_PNG.has(c.type) && !(c.type === 'iCCP' && !keepIcc);
    if (keep) parts.push(b.subarray(c.start, c.end)); else removed += c.end - c.start;
  }
  return { bytes: concat(parts), removed };
}
/** Set (or add) the pHYs chunk to dpi. */
export function setPngDpi(b, dpi) {
  const ppm = Math.round(dpi / 0.0254), d = new Uint8Array(9), dv = new DataView(d.buffer); dv.setUint32(0, ppm); dv.setUint32(4, ppm); d[8] = 1;
  const phys = chunk('pHYs', d), parts = [b.subarray(0, 8)]; let done = false;
  for (const c of pngChunks(b)) {
    if (c.type === 'pHYs') continue;
    if (c.type === 'IDAT' && !done) { parts.push(phys); done = true; }
    parts.push(b.subarray(c.start, c.end));
  }
  return concat(parts);
}
export function inspectImage(b) { if (isJpeg(b)) return inspectJpeg(b); if (isPng(b)) return inspectPng(b); throw new Error('Only JPEG and PNG files can be inspected.'); }
function concat(parts) { let n = 0; parts.forEach((p) => (n += p.length)); const o = new Uint8Array(n); let k = 0; parts.forEach((p) => { o.set(p, k); k += p.length; }); return o; }
export { concat };
