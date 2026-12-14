import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { OUTPUT_NAME_TOOLS, OUTPUT_NAME_EXCLUDED } from '../../src/config/output-names.js';
import { tools } from '../../src/config/tools.registry.js';

const dir = 'src/client/tools';
const files = fs.readdirSync(dir).filter((f) => f.endsWith('.js'));
const src = Object.fromEntries(files.map((f) => [f, fs.readFileSync(path.join(dir, f), 'utf8')]));
const deps = (f, seen = new Set()) => { if (seen.has(f)) return seen; seen.add(f); for (const m of src[f].matchAll(/from '\.\/(_[A-Za-z0-9]+\.js)'/g)) if (src[m[1]]) deps(m[1], seen); return seen; };

describe('output file name coverage', () => {
  const downloading = files.filter((f) => !f.startsWith('_') && [...deps(f)].some((d) => /\bdownload\(/.test(src[d]))).map((f) => f.replace('.js', ''));
  it('every tool that can download a file has the field (or a documented reason not to)', () => {
    const missing = downloading.filter((s) => !OUTPUT_NAME_TOOLS.includes(s) && !OUTPUT_NAME_EXCLUDED[s]);
    expect(missing).toEqual([]);
  });
  it('lists only real tools that download something', () => {
    for (const s of OUTPUT_NAME_TOOLS) { expect(tools.some((t) => t.slug === s), s).toBe(true); expect(downloading.includes(s), s).toBe(true); }
  });
  it('no tool bypasses the shared download() helper', () => {
    for (const f of files) expect(/\.download\s*=|download:\s*[^,}]*\bname\b/.test(src[f].replace(/\{ keep.*?\}/g, '')) && !/function download/.test(src[f]) ? f : null, f).toBeNull();
  });
});
