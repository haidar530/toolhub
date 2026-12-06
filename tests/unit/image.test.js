import { describe, it, expect } from 'vitest';
import { fitInside, resolveSize, centeredCrop, rotatedSize, rotatedBounds, searchQuality, mmToPx, clampRect } from '../../src/engines/image-processing/geometry.js';
import { buildIco, readIcoDirectory } from '../../src/engines/image-processing/ico.js';
import { inspectJpeg, stripJpeg, setJpegDpi, inspectPng, stripPng, setPngDpi, crc32, concat } from '../../src/engines/image-processing/meta.js';

// minimal JPEG: SOI, JFIF, EXIF(with orientation+GPS tag), comment, SOF0 (3x2), SOS...EOI
function jpeg({ exif = true, dpi = 72 } = {}) {
  const jfif = [0xff, 0xe0, 0, 16, 0x4a, 0x46, 0x49, 0x46, 0, 1, 1, 1, dpi >> 8, dpi & 255, dpi >> 8, dpi & 255, 0, 0];
  // TIFF big-endian: header 8 bytes, IFD0 with 2 entries: orientation(0x0112)=6, GPS ptr (0x8825)
  const tiff = [0x4d, 0x4d, 0, 42, 0, 0, 0, 8, 0, 2, 0x01, 0x12, 0, 3, 0, 0, 0, 1, 0, 6, 0, 0, 0x88, 0x25, 0, 4, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 0];
  const exifBody = [0x45, 0x78, 0x69, 0x66, 0, 0, ...tiff]; const exifSeg = [0xff, 0xe1, (exifBody.length + 2) >> 8, (exifBody.length + 2) & 255, ...exifBody];
  const com = [0xff, 0xfe, 0, 6, 0x68, 0x69, 0x21, 0x21];
  const sof = [0xff, 0xc0, 0, 11, 8, 0, 2, 0, 3, 1, 1, 0x11, 0];
  const sos = [0xff, 0xda, 0, 4, 0, 0, 1, 2, 3, 0xff, 0xd9];
  return new Uint8Array([0xff, 0xd8, ...jfif, ...(exif ? exifSeg : []), ...com, ...sof, ...sos]);
}
function png({ phys = false } = {}) {
  const sig = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
  const mk = (type, data) => { const o = new Uint8Array(12 + data.length), dv = new DataView(o.buffer); dv.setUint32(0, data.length); for (let i = 0; i < 4; i++) o[4 + i] = type.charCodeAt(i); o.set(data, 8); dv.setUint32(8 + data.length, crc32(o.subarray(4, 8 + data.length))); return o; };
  const ihdr = new Uint8Array(13); new DataView(ihdr.buffer).setUint32(0, 4); new DataView(ihdr.buffer).setUint32(4, 5); ihdr[8] = 8; ihdr[9] = 2;
  const physD = new Uint8Array(9); new DataView(physD.buffer).setUint32(0, 11811); new DataView(physD.buffer).setUint32(4, 11811); physD[8] = 1;
  return concat([new Uint8Array(sig), mk('IHDR', ihdr), ...(phys ? [mk('pHYs', physD)] : []), mk('tEXt', new TextEncoder().encode('Author\0Me')), mk('IDAT', new Uint8Array([1, 2, 3])), mk('IEND', new Uint8Array())]);
}

describe('geometry', () => {
  it('fits inside without upscaling', () => { expect(fitInside(4000, 3000, 1000, 1000)).toEqual({ width: 1000, height: 750 }); expect(fitInside(500, 300, 1000, 1000)).toEqual({ width: 500, height: 300 }); expect(fitInside(500, 300, 1000, 1000, true)).toEqual({ width: 1000, height: 600 }); });
  it('resolves sizes', () => { expect(resolveSize(800, 600, { width: 400 })).toEqual({ width: 400, height: 300 }); expect(resolveSize(800, 600, { height: 150 })).toEqual({ width: 200, height: 150 }); expect(resolveSize(800, 600, { mode: 'percent', percent: 50 })).toEqual({ width: 400, height: 300 }); expect(resolveSize(800, 600, { width: 100, height: 100, lock: false })).toEqual({ width: 100, height: 100 }); expect(() => resolveSize(800, 600, {})).toThrow(); });
  it('crops centred', () => { expect(centeredCrop(1000, 500, 1)).toEqual({ x: 250, y: 0, width: 500, height: 500 }); expect(centeredCrop(500, 1000, 2)).toEqual({ x: 0, y: 375, width: 500, height: 250 }); });
  it('clamps rects', () => expect(clampRect({ x: -5, y: 10, width: 9999, height: 20 }, 100, 50)).toEqual({ x: 0, y: 10, width: 100, height: 20 }));
  it('rotation sizes', () => { expect(rotatedSize(100, 50, 90)).toEqual({ width: 50, height: 100 }); expect(rotatedSize(100, 50, 270)).toEqual({ width: 50, height: 100 }); expect(rotatedSize(100, 50, 180)).toEqual({ width: 100, height: 50 }); const b = rotatedBounds(100, 100, 45); expect(b.width).toBe(141); });
  it('mm to px', () => { expect(mmToPx(51, 300)).toBe(602); expect(mmToPx(35, 300)).toBe(413); });
  it('searchQuality finds the best fit under a target', async () => {
    const enc = async (q) => Math.round(1000 + q * 9000); // monotonic
    const r = await searchQuality(enc, 5000); expect(r.ok).toBe(true); expect(r.size).toBeLessThanOrEqual(5000); expect(r.size).toBeGreaterThan(4900);
    expect((await searchQuality(enc, 20000)).quality).toBe(0.98);
    const bad = await searchQuality(enc, 500); expect(bad.ok).toBe(false);
  });
});
describe('ico', () => {
  it('builds a valid directory', () => { const a = new Uint8Array([1, 2, 3]), b = new Uint8Array([4, 5]); const ico = buildIco([{ size: 16, bytes: a }, { size: 256, bytes: b }]); const d = readIcoDirectory(ico); expect(d).toHaveLength(2); expect(d[0]).toMatchObject({ width: 16, height: 16, bytes: 3 }); expect(d[1]).toMatchObject({ width: 256, bytes: 2 }); expect([...ico.subarray(d[1].offset, d[1].offset + 2)]).toEqual([4, 5]); });
});
describe('jpeg metadata', () => {
  it('inspects density, size, exif', () => { const i = inspectJpeg(jpeg()); expect(i.width).toBe(3); expect(i.height).toBe(2); expect(i.dpi).toEqual({ x: 72, y: 72 }); expect(i.exif.orientation).toBe(6); expect(i.exif.gps).toBe(true); expect(i.hasComment).toBe(true); });
  it('strips exif and comments but keeps JFIF/pixels', () => { const src = jpeg(); const { bytes, removed } = stripJpeg(src); const i = inspectJpeg(bytes); expect(i.exif).toBeNull(); expect(i.hasComment).toBe(false); expect(i.dpi).toEqual({ x: 72, y: 72 }); expect(removed).toBeGreaterThan(20); expect(bytes.length).toBe(src.length - removed); expect([...bytes.slice(-11)]).toEqual([...src.slice(-11)]); });
  it('sets dpi, adding JFIF when absent', () => { expect(inspectJpeg(setJpegDpi(jpeg(), 300)).dpi).toEqual({ x: 300, y: 300 }); const noJfif = concat([new Uint8Array([0xff, 0xd8]), jpeg().subarray(20)]); expect(inspectJpeg(setJpegDpi(noJfif, 150)).dpi).toEqual({ x: 150, y: 150 }); });
});
describe('png metadata', () => {
  it('reads size and pHYs', () => { const i = inspectPng(png({ phys: true })); expect(i.width).toBe(4); expect(i.height).toBe(5); expect(i.dpi).toEqual({ x: 300, y: 300 }); expect(i.hasText).toBe(true); expect(inspectPng(png()).dpi).toBeNull(); });
  it('strips text chunks', () => { const { bytes, removed } = stripPng(png({ phys: true })); const i = inspectPng(bytes); expect(i.hasText).toBe(false); expect(i.chunks).toEqual(['IHDR', 'pHYs', 'IDAT', 'IEND']); expect(removed).toBeGreaterThan(10); });
  it('sets dpi with valid CRC', () => { const out = setPngDpi(png(), 96); const i = inspectPng(out); expect(i.dpi.x).toBe(96); expect(i.chunks.indexOf('pHYs')).toBeLessThan(i.chunks.indexOf('IDAT')); expect(setPngDpi(out, 300).length).toBe(out.length); });
  it('crc32 matches the known vector', () => expect(crc32(new TextEncoder().encode('IEND'))).toBe(0xae426082));
});

import { boxBlur, pixelate, flatten, replaceColor, unsharp, hexToRgb, guessBackground } from '../../src/engines/image-processing/pixels.js';
const img = (w, h, f) => { const d = new Uint8ClampedArray(w * h * 4); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const [r, g, b, a = 255] = f(x, y); const i = (y * w + x) * 4; d[i] = r; d[i + 1] = g; d[i + 2] = b; d[i + 3] = a; } return d; };
describe('pixels', () => {
  it('blur preserves flat colour and smooths an edge', () => {
    const flat = img(8, 8, () => [100, 150, 200]); boxBlur(flat, 8, 8, 2); expect([...flat.slice(0, 4)]).toEqual([100, 150, 200, 255]);
    const edge = img(10, 1, (x) => (x < 5 ? [0, 0, 0] : [255, 255, 255])); boxBlur(edge, 10, 1, 1); const mid = edge[4 * 4]; expect(mid).toBeGreaterThan(10); expect(mid).toBeLessThan(245);
  });
  it('blur is limited to the rect', () => { const d = img(6, 1, (x) => (x < 3 ? [0, 0, 0] : [255, 255, 255])); boxBlur(d, 6, 1, 1, { rect: { x: 3, y: 0, width: 3, height: 1 } }); expect(d[0]).toBe(0); expect(d[4 * 2]).toBe(0); });
  it('pixelate averages blocks', () => { const d = img(4, 2, (x) => (x < 2 ? [0, 0, 0] : [200, 100, 50])); pixelate(d, 4, 2, 4); expect([...d.slice(0, 3)]).toEqual([100, 50, 25]); expect([...d.slice(12, 15)]).toEqual([100, 50, 25]); });
  it('flatten composites alpha on a colour', () => { const d = img(1, 2, (x, y) => (y ? [10, 20, 30, 255] : [255, 0, 0, 0])); flatten(d, { r: 255, g: 255, b: 255 }); expect([...d.slice(0, 4)]).toEqual([255, 255, 255, 255]); expect([...d.slice(4, 8)]).toEqual([10, 20, 30, 255]); });
  it('replaceColor only touches border-connected matching regions', () => {
    // 5x5: white background, red 3x3 centre containing one white pixel (island) in its middle
    const d = img(5, 5, (x, y) => { if (x === 2 && y === 2) return [255, 255, 255]; return x >= 1 && x <= 3 && y >= 1 && y <= 3 ? [255, 0, 0] : [255, 255, 255]; });
    const n = replaceColor(d, 5, 5, { r: 255, g: 255, b: 255 }, 10, { r: 0, g: 0, b: 255 });
    expect(n).toBe(16); expect([...d.slice(0, 3)]).toEqual([0, 0, 255]); const c = (2 * 5 + 2) * 4; expect([...d.slice(c, c + 3)]).toEqual([255, 255, 255]); // island kept
    const e = img(3, 1, () => [255, 255, 255]); replaceColor(e, 3, 1, { r: 255, g: 255, b: 255 }, 5, null); expect(e[3]).toBe(0);
  });
  it('feather blends near-matches', () => { const d = img(3, 1, (x) => [255 - x * 20, 255, 255]); replaceColor(d, 3, 1, { r: 255, g: 255, b: 255 }, 5, null, { feather: 60, contiguous: false }); expect(d[3]).toBe(0); expect(d[11]).toBeGreaterThan(0); expect(d[11]).toBeLessThan(255); });
  it('unsharp increases edge contrast', () => { const d = img(10, 1, (x) => (x < 5 ? [100, 100, 100] : [150, 150, 150])); unsharp(d, 10, 1, 2, 1); expect(d[4 * 4]).toBeLessThan(100); expect(d[5 * 4]).toBeGreaterThan(150); });
  it('parses hex and guesses a background', () => { expect(hexToRgb('#ff8000')).toEqual({ r: 255, g: 128, b: 0 }); expect(() => hexToRgb('#12')).toThrow(); const d = img(20, 20, (x, y) => (x > 5 && x < 15 && y > 5 && y < 15 ? [0, 0, 0] : [250, 250, 250])); expect(guessBackground(d, 20, 20)).toEqual({ r: 250, g: 250, b: 250 }); });
});
