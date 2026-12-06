import { imagesToPdfTool } from './_img2pdf.js';
export default (root) => imagesToPdfTool(root, { types: ['jpeg', 'png', 'webp', 'gif', 'bmp', 'avif'], label: 'images', accept: 'image/*' });
