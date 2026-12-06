import { h, field, selectEl } from '../ui.js';
import { pdfTool } from './_pdfTool.js';
export default (root) => pdfTool(root, {
  engine: 'js', action: 'Convert to Word (.docx)',
  setup() {
    const brk = h('input', { type: 'checkbox', checked: true });
    return {
      nodes: [h('label', { class: 'check' }, brk, 'Start each PDF page on a new page in Word'), h('div', { class: 'status info' }, h('span', {}, h('strong', {}, 'What to expect: '), 'the text of the PDF is extracted and placed into an editable Word document with paragraphs and basic headings. Images, tables, columns, fonts and exact layout are not reproduced. Scanned PDFs contain no text and need OCR first.'))],
      async run({ files, progress }) {
        const f = files[0], { openPdfJs } = await import('./_pdf.js'), T = await import('../../engines/pdf-processing/text.js'), D = await import('docx'), doc = await openPdfJs(f.bytes), pages = [];
        try { for (let i = 1; i <= doc.numPages; i++) { const tc = await (await doc.getPage(i)).getTextContent(); pages.push(T.linesToBlocks(T.itemsToLines(tc.items))); progress(i / doc.numPages * 0.8); } } finally { doc.destroy(); }
        const total = pages.reduce((n, p) => n + p.reduce((m, b) => m + b.text.replace(/\s/g, '').length, 0), 0); if (!total) throw new Error('No text was found in this PDF. It probably contains scanned images. Run the pages through the Image to Text (OCR) tool first.');
        const children = []; pages.forEach((blocks, pi) => { blocks.forEach((b, bi) => children.push(new D.Paragraph({ pageBreakBefore: brk.checked && pi > 0 && bi === 0, heading: b.heading ? D.HeadingLevel.HEADING_2 : undefined, spacing: { after: 140 }, children: [new D.TextRun({ text: b.text, bold: b.heading })] }))); });
        const blob = await D.Packer.toBlob(new D.Document({ creator: 'PDF to Word converter', sections: [{ children }] })); progress(1);
        const empty = pages.map((p, i) => (p.length ? 0 : i + 1)).filter(Boolean);
        return [{ name: `${f.base}.docx`, blob, note: `${pages.length} page${pages.length === 1 ? '' : 's'} converted${empty.length ? `; no text on page${empty.length > 1 ? 's' : ''} ${empty.slice(0, 8).join(', ')}` : ''}. Check the result in Word: layout is simplified.` }];
      },
    };
  },
});
