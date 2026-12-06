import { h, field, sniff } from '../ui.js';
import { imageTool, drawTo, canvasBlob, EXT, MIME } from './_img.js';
/** HEIC/HEIF -> JPG or PNG. libheif-js (libheif compiled to WebAssembly) is loaded only when a HEIC file is chosen. */
export async function decodeHeic(file) {
  const kind = await sniff(file);
  if (kind !== 'heic') {
    if (kind === 'jpeg' || kind === 'png' || kind === 'webp') throw new Error(`${file.name} is already a ${kind.toUpperCase()} image, not HEIC. Use the Image Converter tools instead.`);
    throw new Error(`${file.name} does not look like a HEIC/HEIF photo.`);
  }
  const lib = (await import('libheif-js/wasm-bundle')).default;
  let bitmap, multi = false;
  try {
    const dec = new lib.HeifDecoder(), imgs = dec.decode(new Uint8Array(await file.arrayBuffer()));
    if (!imgs?.length) throw new Error('no image found in the file');
    multi = imgs.length > 1; const im = imgs[0], w = im.get_width(), hh = im.get_height();
    if (w * hh > 120e6) throw new Error(`the photo is very large (${w}×${hh})`);
    const rgba = new ImageData(w, hh);
    await new Promise((res, rej) => im.display(rgba, (r) => (r ? res() : rej(new Error('unsupported HEIC variant')))));
    bitmap = await createImageBitmap(rgba);
  } catch (e) { throw new Error(`${file.name} could not be decoded (${e?.message || e?.code || 'unsupported HEIC variant'}). Some newer HEIC variants are not supported by this converter.`); }
  return { bitmap, kind: 'heic', multi };
}
export function heicTool(root, { to }) {
  const mime = MIME[to], lossy = to === 'jpg';
  return imageTool(root, {
    multiple: true, maxFiles: 30, zipName: `heic-to-${to}`, showSaving: false, decode: decodeHeic,
    accept: '.heic,.heif,image/heic,image/heif', title: 'Drop HEIC photos here or click to choose', hint: 'HEIC / HEIF · processed on your device, never uploaded',
    setup(api) {
      const q = h('input', { type: 'range', min: 50, max: 100, value: 92, 'aria-label': 'Quality' }), qv = h('output', {}, '92%');
      q.addEventListener('input', () => { qv.textContent = `${q.value}%`; api.rerun(); });
      return {
        nodes: [lossy ? field('Quality', h('div', { class: 'row', style: { alignItems: 'center' } }, q, qv)) : h('p', { class: 'hint' }, 'PNG is lossless, so the file will be larger than a JPG.')],
        async run(ctx) {
          const blob = await canvasBlob(drawTo(ctx.bitmap, ctx.width, ctx.height, { bg: lossy ? '#ffffff' : null, smooth: false }), mime, lossy ? Number(q.value) / 100 : undefined);
          return { blob, name: `${ctx.base}.${EXT[mime]}`, width: ctx.width, height: ctx.height, note: ctx.file.size && 'Photo metadata such as location is not carried into the converted file.' };
        },
      };
    },
  });
}
