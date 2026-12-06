// Dev server: builds with drafts + untested tools included, serves dist/, rebuilds on source changes.
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { serve } from './serve.js';
const root = path.resolve(import.meta.dirname, '..');
const env = { ...process.env, INCLUDE_DRAFTS: '1', INCLUDE_UNTESTED: '1' };
const build = () => { const r = spawnSync('node', ['scripts/build.js'], { cwd: root, env, stdio: 'inherit' }); return r.status === 0; };
build();
let timer;
fs.watch(path.join(root, 'src'), { recursive: true }, (_, f) => { if (/generated/.test(f || '')) return; clearTimeout(timer); timer = setTimeout(build, 300); });
const port = Number(process.env.PORT || 5173);
await serve(path.join(root, 'dist'), port);
console.log(`Dev server: http://localhost:${port}/  (drafts and not-yet-tested tools are visible in dev only)`);
