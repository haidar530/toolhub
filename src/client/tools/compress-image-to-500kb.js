import { compressTool } from './_compress.js';
export default (root) => compressTool(root, { targetBytes: 500 * 1024 });
