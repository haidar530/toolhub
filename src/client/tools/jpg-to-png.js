import { convertTool } from './_convert.js';
export default (root) => convertTool(root, { to: 'png', from: ['jpg','jpeg'] });
