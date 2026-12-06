import { imagesToPdfTool } from './_img2pdf.js';
export default (root) => imagesToPdfTool(root, { types: ['jpeg'], label: 'JPG images', accept: 'image/jpeg,.jpg,.jpeg' });
