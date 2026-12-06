import { imagesToPdfTool } from './_img2pdf.js';
export default (root) => imagesToPdfTool(root, { types: ['png'], label: 'PNG images', accept: 'image/png,.png' });
