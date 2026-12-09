import { h, field, selectEl } from '../ui.js';
import { pdfTool } from './_pdfTool.js';
export default (root) => pdfTool(root, {
  engine: 'js', action: 'Convert to Word (.docx)',
  setup() {
    const brk = h('input', { type: 'checkbox', checked: true }), incImg = h('input', { type: 'checkbox', checked: true });
    return {
      nodes: [h('label', { class: 'check' }, brk, 'Start each PDF page on a new page in Word'), h('label', { class: 'check' }, incImg, 'Include pictures found in the PDF'), h('div', { class: 'status info' }, h('span', {}, h('strong', {}, 'What to expect: '), 'the text of the PDF is extracted and placed into an editable Word document with paragraphs and basic headings. Text is read in reading order (two-column pages are read column by column), larger text becomes headings, and pictures are carried over. Tables are not rebuilt (their text comes through as paragraphs), and fonts, colours and exact layout are not reproduced. Scanned PDFs contain no text and need OCR first.'))],
      async run({ files, progress }) {
        let nImg = 0; const f = files[0], { openPdfJs, extractPageImages } = await import('./_pdf.js'), T = await import('../../engines/pdf-processing/text.js'), D = await import('docx'), doc = await openPdfJs(f.bytes), pages = [];
        try { for (let i = 1; i <= doc.numPages; i++) { const pg = await doc.getPage(i), tc = await pg.getTextContent(), cols = T.splitColumns(tc.items, pg.getViewport({ scale: 1 }).width); const blocks = cols.flatMap((c) => T.linesToBlocks(T.itemsToLines(c))); let imgs = []; try { imgs = incImg.checked ? await extractPageImages(pg) : []; } catch { imgs = []; } nImg += imgs.length; pages.push(Object.assign(blocks, { imgs, multi: cols.length > 1 })); progress(i / doc.numPages * 0.8); } } finally { doc.destroy(); }
        const total = pages.reduce((n, p) => n + p.reduce((m, b) => m + b.text.replace(/\s/g, '').length, 0), 0); if (!total) throw new Error('No text was found in this PDF. It probably contains scanned images. Run the pages through the Image to Text (OCR) tool first.');
        const children = [];
        pages.forEach((blocks, pi) => {
          const els = blocks.map((b) => ({ y: b.y, b })), ims = (blocks.imgs || []).map((im) => ({ y: im.y + im.hPt, im })), seq = blocks.multi ? [...els, ...ims] : [...els, ...ims].sort((a, c) => c.y - a.y); let first = true;
          for (const e of seq) {
            const pb = brk.checked && pi > 0 && first; first = false;
            if (e.b) children.push(new D.Paragraph({ pageBreakBefore: pb, heading: e.b.heading ? D.HeadingLevel.HEADING_2 : undefined, spacing: { after: 140 }, children: [new D.TextRun({ text: e.b.text, bold: e.b.heading })] }));
            else { const k = Math.min(1, 600 / (e.im.wPt * 96 / 72)); children.push(new D.Paragraph({ pageBreakBefore: pb, spacing: { after: 140 }, children: [new D.ImageRun({ type: 'png', data: e.im.png, transformation: { width: Math.round(e.im.wPt * 96 / 72 * k), height: Math.round(e.im.hPt * 96 / 72 * k) } })] })); }
          }
        });
        const blob = await D.Packer.toBlob(new D.Document({ creator: 'PDF to Word converter', sections: [{ children }] })); progress(1);
        const empty = pages.map((p, i) => (p.length ? 0 : i + 1)).filter(Boolean);
        return [{ name: `${f.base}.docx`, blob, note: `${pages.length} page${pages.length === 1 ? '' : 's'} converted${empty.length ? `; no text on page${empty.length > 1 ? 's' : ''} ${empty.slice(0, 8).join(', ')}` : ''}. ${nImg ? ` ${nImg} picture${nImg === 1 ? '' : 's'} included.` : ''} Check the result in Word: layout is simplified.` }];
      },
    };
  },
});
