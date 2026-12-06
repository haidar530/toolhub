// Validates the registry, status file, tool modules and content. Exits 1 on any problem.
import fs from 'node:fs';
import path from 'node:path';
import { tools } from '../src/config/tools.registry.js';
import { categories } from '../src/config/categories.js';
import { toolStatus as status } from '../src/config/tool-status.js';
import { toolContent } from '../src/content/tool-content.js';
const root = path.resolve(import.meta.dirname, '..');
const errs = [], warn = [];
const cats = new Set(categories.map((c) => c.id)), slugs = new Set(), ids = new Set();
const EXPECT = { image: 30, pdf: 17, calculators: 13, text: 12, seo: 5, design: 9, business: 6, utility: 12, developer: 6 };
const count = {};
for (const t of tools) {
  if (slugs.has(t.slug)) errs.push(`duplicate slug ${t.slug}`); slugs.add(t.slug);
  if (ids.has(t.n)) errs.push(`duplicate number ${t.n}`); ids.add(t.n);
  if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(t.slug)) errs.push(`bad slug ${t.slug}`);
  if (!cats.has(t.category)) errs.push(`${t.slug}: unknown category ${t.category}`);
  count[t.category] = (count[t.category] || 0) + 1;
  const st = status[t.slug]; if (!st) errs.push(`${t.slug}: missing in tool-status.js`);
  else if (st.impl === 'Implemented' && !fs.existsSync(path.join(root, 'src/client/tools', t.slug + '.js'))) errs.push(`${t.slug}: marked Implemented but module is missing`);
  if (st?.impl === 'Implemented' && st.test === 'Passed' && !toolContent[t.slug]) errs.push(`${t.slug}: published without content`);
  for (const r of t.related || []) if (!tools.some((x) => x.slug === r)) errs.push(`${t.slug}: related tool ${r} does not exist`);
}
for (const s of Object.keys(status)) if (!slugs.has(s)) errs.push(`status entry for unknown tool ${s}`);
for (const [c, n] of Object.entries(EXPECT)) if (count[c] !== n) errs.push(`category ${c}: expected ${n} tools, found ${count[c] || 0}`);
if (tools.length !== 110) errs.push(`expected 110 tools, found ${tools.length}`);
const modules = fs.readdirSync(path.join(root, 'src/client/tools')).filter((f) => !f.startsWith('_')).map((f) => f.replace(/\.js$/, ''));
for (const m of modules) if (!slugs.has(m)) warn.push(`module ${m}.js has no registry entry`);
const published = tools.filter((t) => status[t.slug]?.impl === 'Implemented' && status[t.slug]?.test === 'Passed').length;
console.log(`${tools.length} tools, ${published} published, ${Object.keys(count).length} categories`);
warn.forEach((w) => console.warn('warn:', w)); errs.forEach((e) => console.error('error:', e));
process.exit(errs.length ? 1 : 0);
