// Runs every e2e script in order. Requires: npm run build (with INCLUDE_UNTESTED=1 while tools are still being tested).
import { spawnSync } from 'node:child_process';
const files = ['smoke.js', 'functional.js', 'images.js', 'pdfs.js', 'design.js', 'ml.js', 'qa.js', 'controls.js', 'layout.js', 'search.js', 'essential.js', 'a11y.js'];
let bad = 0; // filenames.js (output file name checks) is appended below so the list above stays merge-friendly
for (const f of [...files, 'filenames.js']) { const r = spawnSync('node', [new URL('./' + f, import.meta.url).pathname], { stdio: 'inherit' }); if (r.status) bad++; }
process.exit(bad ? 1 : 0);
