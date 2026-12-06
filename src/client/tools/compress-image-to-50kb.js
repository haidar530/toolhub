import { compressTool } from './_compress.js';
export default (root) => compressTool(root, { targetBytes: 50 * 1024 });
