import { compressTool } from './_compress.js';
export default (root) => compressTool(root, { targetBytes: 1024 * 1024 });
