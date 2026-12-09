// Font preparation for @pdf-lib/fontkit.
//
// fontkit's TrueType subsetter always writes a *short* `loca` table (offsets/2). If the source font uses the long `loca`
// format and has glyphs with an odd byte length (Carlito, Noto Sans Arabic, Noto Sans SC, ...), every glyph after the first
// odd one is misaligned in the subset and renders blank. We therefore pad each glyph to an even length in memory before
// handing the font to fontkit. The font files shipped in /public/fonts stay byte-for-byte unmodified (the OFL fonts declare
// Reserved Font Names); only the in-memory copy used for the PDF embedding is adjusted.
import { unzlibSync } from 'fflate';

const u32 = (d, o) => ((d[o] << 24) | (d[o + 1] << 16) | (d[o + 2] << 8) | d[o + 3]) >>> 0;
const u16 = (d, o) => (d[o] << 8) | d[o + 1];
const tag = (d, o) => String.fromCharCode(d[o], d[o + 1], d[o + 2], d[o + 3]);
const put32 = (d, o, v) => { d[o] = v >>> 24; d[o + 1] = (v >>> 16) & 255; d[o + 2] = (v >>> 8) & 255; d[o + 3] = v & 255; };

/** Read the table directory of an sfnt (TTF/OTF) or WOFF file → { tables: {tag: Uint8Array}, flavor, woff } */
export function readTables(bytes) {
  const d = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes), sig = tag(d, 0), tables = {};
  if (sig === 'wOFF') {
    const n = u16(d, 12), flavor = u32(d, 4);
    for (let i = 0; i < n; i++) {
      const e = 44 + 20 * i, off = u32(d, e + 4), comp = u32(d, e + 8), orig = u32(d, e + 12), raw = d.subarray(off, off + comp);
      tables[tag(d, e)] = comp < orig ? unzlibSync(raw) : raw.slice();
    }
    return { tables, flavor, woff: true };
  }
  if (sig === 'wOF2') throw new Error('WOFF2 fonts are not supported');
  const n = u16(d, 4);
  for (let i = 0; i < n; i++) { const e = 12 + 16 * i, off = u32(d, e + 8), len = u32(d, e + 12); tables[tag(d, e)] = d.subarray(off, off + len); }
  return { tables, flavor: u32(d, 0), woff: false };
}

function checksum(d) { let s = 0; const n = d.length & ~3; for (let i = 0; i < n; i += 4) s = (s + u32(d, i)) >>> 0; if (d.length & 3) { let last = 0; for (let i = n; i < d.length; i++) last |= d[i] << (24 - 8 * (i - n)); s = (s + (last >>> 0)) >>> 0; } return s; }

/** Assemble an sfnt from a table map. */
export function buildSfnt(tables, flavor = 0x00010000) {
  const tags = Object.keys(tables).sort(), n = tags.length;
  let total = 12 + 16 * n; const padded = tags.map((t) => (tables[t].length + 3) & ~3); total += padded.reduce((a, b) => a + b, 0);
  const out = new Uint8Array(total); put32(out, 0, flavor); out[4] = n >> 8; out[5] = n & 255;
  let es = 1, log = 0; while (es * 2 <= n) { es *= 2; log++; } const sr = es * 16; out[6] = sr >> 8; out[7] = sr & 255; out[8] = log >> 8; out[9] = log & 255; const rs = n * 16 - sr; out[10] = rs >> 8; out[11] = rs & 255;
  let off = 12 + 16 * n;
  tags.forEach((t, i) => { const e = 12 + 16 * i, body = tables[t]; for (let k = 0; k < 4; k++) out[e + k] = t.charCodeAt(k); put32(out, e + 4, checksum(body)); put32(out, e + 8, off); put32(out, e + 12, body.length); out.set(body, off); off += padded[i]; });
  return out;
}

/** Returns true when the font has the long-loca + odd glyph length layout that breaks fontkit subsetting. */
export function needsGlyphPadding(tables) {
  const { head, loca, maxp } = tables; if (!head || !loca || !maxp) return false;
  if (((head[50] << 8) | head[51]) !== 1) return false; // short loca is always even-aligned
  const ng = u16(maxp, 4); let prev = u32(loca, 0);
  for (let i = 1; i <= ng; i++) { const o = u32(loca, 4 * i); if ((o - prev) & 1) return true; prev = o; }
  return false;
}

/**
 * Prepare font bytes for fontkit + pdf-lib subsetting. Returns the original bytes when no change is needed
 * (so ordinary TTFs cost nothing); otherwise an equivalent TrueType font with even glyph lengths.
 */
export function prepareFont(bytes) {
  const src = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes), { tables, flavor, woff } = readTables(src);
  if (!needsGlyphPadding(tables)) return src;
  const ng = u16(tables.maxp, 4), { loca, glyf } = tables, offs = new Array(ng + 1);
  for (let i = 0; i <= ng; i++) offs[i] = u32(loca, 4 * i);
  let size = 0; for (let i = 0; i < ng; i++) size += (offs[i + 1] - offs[i] + 1) & ~1;
  const nglyf = new Uint8Array(size), nloca = new Uint8Array(4 * (ng + 1)); let pos = 0;
  for (let i = 0; i < ng; i++) { put32(nloca, 4 * i, pos); const len = offs[i + 1] - offs[i]; nglyf.set(glyf.subarray(offs[i], offs[i + 1]), pos); pos += (len + 1) & ~1; }
  put32(nloca, 4 * ng, pos);
  const head = tables.head.slice(); put32(head, 8, 0); // checkSumAdjustment is not validated by fontkit/FreeType
  return buildSfnt({ ...tables, glyf: nglyf, loca: nloca, head }, woff ? 0x00010000 : flavor);
}
