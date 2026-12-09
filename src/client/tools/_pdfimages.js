// Re-encode the JPEG images embedded in a PDF at lower quality / size while leaving text, fonts and layout untouched.
// Only 8-bit DeviceRGB / DeviceGray DCT (JPEG) images are touched; everything else is kept byte-for-byte.
import { PDFDocument, PDFName, PDFNumber, PDFRawStream, PDFArray } from 'pdf-lib';
import { canvasBlob, makeCanvas } from './_img.js';

const nm = (o) => (o instanceof PDFName ? o.decodeText?.() ?? String(o).replace(/^\//, '') : null);

export async function recompressPdfImages(bytes, { quality = 0.7, maxSide = 1600, minBytes = 15 * 1024, progress = () => {} } = {}) {
  const doc = await PDFDocument.load(bytes, { updateMetadata: false });
  const list = doc.context.enumerateIndirectObjects().filter(([, o]) => o instanceof PDFRawStream);
  let found = 0, changed = 0, before = 0, after = 0, i = 0;
  for (const [, obj] of list) {
    progress(++i / list.length);
    const d = obj.dict;
    if (nm(d.get(PDFName.of('Subtype'))) !== 'Image') continue;
    const filter = d.get(PDFName.of('Filter')); const fname = filter instanceof PDFArray ? (filter.size() === 1 ? nm(filter.get(0)) : null) : nm(filter);
    const cs = nm(d.get(PDFName.of('ColorSpace')));
    const bpc = d.get(PDFName.of('BitsPerComponent'))?.asNumber?.();
    if (fname !== 'DCTDecode' || !(cs === 'DeviceRGB' || cs === 'DeviceGray') || (bpc && bpc !== 8) || d.has(PDFName.of('Decode')) || d.has(PDFName.of('Mask'))) continue;
    const raw = obj.contents; found++;
    if (raw.length < minBytes) continue;
    let bmp; try { bmp = await createImageBitmap(new Blob([raw], { type: 'image/jpeg' }), { imageOrientation: 'none' }); } catch { continue; }
    const s = Math.min(1, maxSide / Math.max(bmp.width, bmp.height)), w = Math.max(1, Math.round(bmp.width * s)), h = Math.max(1, Math.round(bmp.height * s));
    const c = makeCanvas(w, h), g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, w, h); g.imageSmoothingQuality = 'high'; g.drawImage(bmp, 0, 0, w, h); bmp.close?.();
    const blob = await canvasBlob(c, 'image/jpeg', quality), out = new Uint8Array(await blob.arrayBuffer());
    if (out.length >= raw.length * 0.92) continue; // not worth it: keep the original image
    obj.contents = out; d.set(PDFName.of('Width'), PDFNumber.of(w)); d.set(PDFName.of('Height'), PDFNumber.of(h)); d.set(PDFName.of('ColorSpace'), PDFName.of('DeviceRGB')); d.set(PDFName.of('BitsPerComponent'), PDFNumber.of(8)); d.set(PDFName.of('Length'), PDFNumber.of(out.length));
    changed++; before += raw.length; after += out.length;
  }
  const saved = await doc.save({ useObjectStreams: true, addDefaultPage: false });
  return { bytes: saved, found, changed, before, after };
}
