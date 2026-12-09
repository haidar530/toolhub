import { h, field, selectEl, fmtBytes } from '../ui.js';
import { imageTool, drawTo, canvasBlob } from './_img.js';
import { isJpeg, isPng, inspectJpeg, inspectPng, stripJpeg, stripPng } from '../../engines/image-processing/meta.js';
export default (root) => imageTool(root, { compare: false,
  multiple: true, zipName: 'clean-images', showSaving: false,
  setup(api) {
    const icc = h('input', { type: 'checkbox', checked: true }); icc.addEventListener('input', api.rerun);
    return {
      nodes: [h('label', { class: 'check' }, icc, 'Keep the colour profile (recommended; it is not personal data)'), h('p', { class: 'hint' }, 'JPG and PNG files are cleaned directly at byte level, so the pixels are not re-compressed and quality is unchanged. Other formats are re-drawn on a canvas, which drops all metadata but re-encodes the image.')],
      async run(ctx) {
        const bytes = new Uint8Array(await ctx.file.arrayBuffer()); let found = [], out, note, name;
        if (isJpeg(bytes)) {
          const info = inspectJpeg(bytes);
          if (info.exif) { found.push('EXIF'); if (info.exif.gps) found.push('GPS location'); if (info.exif.make || info.exif.model) found.push(`camera (${[info.exif.make, info.exif.model].filter(Boolean).join(' ')})`); if (info.exif.dateTime) found.push(`date taken (${info.exif.dateTime})`); }
          if (info.hasXmp) found.push('XMP'); if (info.hasIptc) found.push('IPTC'); if (info.hasComment) found.push('comments');
          if (info.exif && info.exif.orientation > 1) { // stripping would change how the photo is displayed, so redraw upright
            const blob = await canvasBlob(drawTo(ctx.bitmap, ctx.width, ctx.height, { bg: '#fff', smooth: false }), 'image/jpeg', 0.95);
            return { blob, name: `${ctx.base}-clean.jpg`, width: ctx.width, height: ctx.height, note: `Removed: ${found.join(', ')}. This photo was stored rotated (EXIF orientation ${info.exif.orientation}), so it was re-saved upright at 95% quality instead of byte-level cleaning.` };
          }
          const r = stripJpeg(bytes, { keepIcc: icc.checked }); out = new Blob([r.bytes], { type: 'image/jpeg' }); name = `${ctx.base}-clean.jpg`; note = found.length ? `Removed: ${found.join(', ')} (${fmtBytes(r.removed)}).` : 'No EXIF, XMP, IPTC or comment data was found. The file was left unchanged.';
        } else if (isPng(bytes)) {
          const info = inspectPng(bytes); if (info.hasText) found.push('text chunks (author, software, comments)'); if (info.hasExif) found.push('EXIF');
          const r = stripPng(bytes, { keepIcc: icc.checked }); out = new Blob([r.bytes], { type: 'image/png' }); name = `${ctx.base}-clean.png`; note = r.removed ? `Removed ${fmtBytes(r.removed)} of metadata${found.length ? `: ${found.join(', ')}` : ''}.` : 'No metadata chunks were found. The file was left unchanged.';
        } else {
          out = await canvasBlob(drawTo(ctx.bitmap, ctx.width, ctx.height, { smooth: false }), 'image/png'); name = `${ctx.base}-clean.png`; note = `${ctx.kind.toUpperCase()} files are re-drawn and saved as PNG, which removes all embedded metadata (the image is re-encoded losslessly).`;
        }
        return { blob: out, name, width: ctx.width, height: ctx.height, note };
      },
    };
  },
});
