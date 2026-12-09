import { h, field, selectEl } from '../ui.js';
import { pdfTool } from './_pdfTool.js';
export default (root) => pdfTool(root, {
  engine: 'js', action: 'Convert to Word (.docx)',
  setup() {
    const brk = h('input', { type: 'checkbox', checked: true }), incImg = h('input', { type: 'checkbox', checked: true });
    return {
      nodes: [h('label', { class: 'check' }, brk, 'Start each PDF page on a new page in Word'), h('label', { class: 'check' }, incImg, 'Include pictures found in the PDF'), h('div', { class: 'status info' }, h('span', {}, h('strong', {}, 'What to expect: '), 'the text of the PDF is extracted and placed into an editable Word document. Font names, sizes, bold and italic, alignment, indents, simple bullets, page size and margins are carried over where the PDF exposes them; repeated header/footer text and page numbers are moved into Word’s header/footer; two-column pages are read column by column; pictures are carried over. Tables are not rebuilt (their text comes through as paragraphs), text colours, text boxes and exact positions are not reproduced, and fonts that are not installed in Word are substituted by Word. Scanned PDFs contain no text and need OCR first.'))],
      async run({ files, progress }) {
        let nImg = 0; const f = files[0], { openPdfJs, extractPageImages } = await import('./_pdf.js'), T = await import('../../engines/pdf-processing/text.js'), D = await import('docx'), doc = await openPdfJs(f.bytes, { fontProps: true }), raw = []; let size = null;
        try {
          for (let i = 1; i <= doc.numPages; i++) {
            const pg = await doc.getPage(i), vp = pg.getViewport({ scale: 1 }); if (!size) size = { w: vp.width, h: vp.height };
            try { await pg.getOperatorList(); } catch { /* fonts stay unnamed */ }
            const tc = await pg.getTextContent(), cols = T.splitColumns(tc.items, vp.width), fontInfo = (it) => { try { return T.parseFontName(pg.commonObjs.has(it.fontName) ? pg.commonObjs.get(it.fontName).name : ''); } catch { return {}; } };
            let imgs = []; try { imgs = incImg.checked ? await extractPageImages(pg) : []; } catch { imgs = []; } nImg += imgs.length;
            raw.push({ cols: cols.map((c) => T.itemsToRichLines(c, fontInfo)), imgs, multi: cols.length > 1, w: vp.width, h: vp.height }); progress(i / doc.numPages * 0.7);
          }
        } finally { doc.destroy(); }
        const run = T.stripRunning(raw.map((r) => ({ lines: r.cols.flat(), h: r.h }))), keep = new Set(run.pages.flat());
        const pages = raw.map((r) => { const blocks = r.cols.flatMap((c) => T.richBlocks(c.filter((l) => keep.has(l)), r.w)); return Object.assign(blocks, { imgs: r.imgs, multi: r.multi }); });
        const total = pages.reduce((n, p) => n + p.reduce((m, b) => m + b.text.replace(/\s/g, '').length, 0), 0); if (!total) throw new Error('No text was found in this PDF. It probably contains scanned images. Run the pages through the Image to Text (OCR) tool first.');
        // page geometry from the first page: margins estimated from where the body text sits
        const body = run.pages.flat(), cl = (v, lo = 24, hi = 144) => Math.max(lo, Math.min(hi, v)), tw = (pt) => Math.round(pt * 20);
        const mL = cl(Math.min(...body.map((l) => l.x0))), mR = cl(size.w - Math.max(...body.map((l) => l.x1))), mT = cl(size.h - Math.max(...body.filter((l) => l.y < size.h * 0.9).map((l) => l.y), size.h - 72)), mB = cl(Math.min(...body.filter((l) => l.y > size.h * 0.1).map((l) => l.y), 72) - 0, 24, 144);
        const bodyPx = (size.w - mL - mR) * 96 / 72, mk = (r) => new D.TextRun({ text: r.text, bold: r.bold || undefined, italics: r.italic || undefined, size: Math.round(r.size * 2), font: r.family || undefined });
        const children = [];
        pages.forEach((blocks, pi) => {
          const els = blocks.map((b) => ({ y: b.y, b })), ims = (blocks.imgs || []).map((im) => ({ y: im.y + im.hPt, im })), seq = blocks.multi ? [...els, ...ims] : [...els, ...ims].sort((a, c) => c.y - a.y); let first = true;
          for (const e of seq) {
            const pb = brk.checked && pi > 0 && first; first = false;
            if (e.b) { const b = e.b; children.push(new D.Paragraph({ pageBreakBefore: pb, heading: b.heading ? D.HeadingLevel.HEADING_2 : undefined, alignment: { center: D.AlignmentType.CENTER, right: D.AlignmentType.RIGHT, left: undefined }[b.align], indent: b.indent ? { left: tw(b.indent) } : undefined, bullet: b.bullet ? { level: 0 } : undefined, spacing: { before: tw(b.spaceBefore), after: tw(4) }, children: b.runs.map(mk) })); }
            else { const k = Math.min(1, bodyPx / (e.im.wPt * 96 / 72)); children.push(new D.Paragraph({ pageBreakBefore: pb, spacing: { after: 140 }, children: [new D.ImageRun({ type: 'png', data: e.im.png, transformation: { width: Math.round(e.im.wPt * 96 / 72 * k), height: Math.round(e.im.hPt * 96 / 72 * k) } })] })); }
          }
        });
        const hf = (runs, withNum) => runs ? new D.Paragraph({ children: withNum ? [new D.TextRun({ children: [D.PageNumber.CURRENT], size: Math.round((runs[0]?.size || 10) * 2) })] : runs.map(mk) }) : null;
        const hdr = hf(run.header, false), ftr = hf(run.footer, run.pageNumber);
        const blob = await D.Packer.toBlob(new D.Document({ creator: 'PDF to Word converter', sections: [{ properties: { page: { size: { width: tw(size.w), height: tw(size.h) }, margin: { left: tw(mL), right: tw(mR), top: tw(mT), bottom: tw(mB), header: tw(Math.min(36, mT / 2)), footer: tw(Math.min(36, mB / 2)) } } }, headers: hdr ? { default: new D.Header({ children: [hdr] }) } : undefined, footers: ftr ? { default: new D.Footer({ children: [ftr] }) } : undefined, children }] })); progress(1);
        const empty = pages.map((p, i) => (p.length ? 0 : i + 1)).filter(Boolean), named = body.some((l) => l.runs.some((r) => r.family));
        return [{ name: `${f.base}.docx`, blob, note: `${pages.length} page${pages.length === 1 ? '' : 's'} converted${empty.length ? `; no text on page${empty.length > 1 ? 's' : ''} ${empty.slice(0, 8).join(', ')}` : ''}.${nImg ? ` ${nImg} picture${nImg === 1 ? '' : 's'} included.` : ''}${run.header || run.footer ? ' Repeated header/footer text was moved into the Word header/footer.' : ''}${named ? '' : ' Font names could not be read from this PDF, so Word’s default font is used.'} Tables are not rebuilt and text colours are not carried over; check the result in Word.` }];
      },
    };
  },
});
