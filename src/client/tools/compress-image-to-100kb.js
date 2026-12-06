import { compressTool } from './_compress.js';
export default (root) => compressTool(root, { targetBytes: 100 * 1024 });
