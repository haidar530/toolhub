// Generates one 1200x630 social-sharing image per tool category: public/images/og/<category-slug>.jpg
// Run `node scripts/make-og-images.mjs` after changing categories, the brand name or the published tool list; commit the PNGs.
// Artwork is original (brand colours, the category icon from lucide-static, real tool names); nothing is fetched from the network.
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { site } from '../src/config/site.config.js';
import { categories } from '../src/config/categories.js';
import { publishedTools } from '../src/config/tools.registry.js';
import { icon } from '../src/templates/html.js';
const { chromium } = createRequire(import.meta.url)('playwright');
const out = path.resolve(import.meta.dirname, '../public/images/og');
fs.mkdirSync(out, { recursive: true });
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;');
const logoUri = 'data:image/png;base64,' + fs.readFileSync(path.resolve(import.meta.dirname, '../public/images/brand/toolhubs24-logo-600.png')).toString('base64');
const mark = '<svg viewBox="0 0 64 64" width="56" height="56"><rect width="64" height="64" rx="14" fill="#2563EB"/><path d="M18 22h28M18 32h28M18 42h18" stroke="#fff" stroke-width="5" stroke-linecap="round" fill="none"/></svg>';
const css = `*{box-sizing:border-box}body{margin:0;width:1200px;height:630px;font-family:system-ui,-apple-system,"Segoe UI",Roboto,Helvetica,Arial,sans-serif;color:#0f172a;background:linear-gradient(135deg,#eff6ff,#dbeafe);position:relative;overflow:hidden}
.brand{position:absolute;left:80px;top:34px;display:flex;align-items:center;gap:16px;font-size:36px;font-weight:800}
.circle{position:absolute;right:-140px;top:-120px;width:620px;height:620px;border-radius:50%;background:#bfdbfe;opacity:.55}
.circle2{position:absolute;right:120px;bottom:-200px;width:420px;height:420px;border-radius:50%;background:#93c5fd;opacity:.35}
.tile{position:absolute;right:110px;top:150px;width:300px;height:300px;border-radius:64px;background:#fff;box-shadow:0 30px 70px rgba(30,64,175,.25);display:grid;place-items:center;color:#2563eb}
.tile svg{width:170px;height:170px;stroke-width:1.6}
.copy{position:absolute;left:80px;top:180px;width:660px}
h1{margin:0;font-size:76px;line-height:1.05;letter-spacing:-2px}
.sub{margin-top:22px;font-size:34px;line-height:1.3;color:#334155}
.pills{position:absolute;left:80px;bottom:70px;display:flex;gap:14px}
.pill{background:#fff;border:2px solid #bfdbfe;color:#1e40af;border-radius:999px;padding:10px 22px;font-size:26px;font-weight:650}
.count{position:absolute;left:80px;top:122px;font-size:28px;font-weight:700;color:#1e40af}`;
const b = await chromium.launch(); const ctx = await b.newContext({ viewport: { width: 1200, height: 630 } });
for (const c of categories) {
  const list = publishedTools().filter((t) => t.category === c.id);
  if (!list.length) continue;
  const names = list.slice(0, 3).map((t) => t.name.length > 22 ? t.name.replace(/ (Converter|Generator|Calculator)$/, '') : t.name);
  const html = `<style>${css}</style><body><div class="circle"></div><div class="circle2"></div>
<div class="brand"><img src="${logoUri}" alt="" style="height:78px;width:auto"></div>
<div class="copy"><h1>${esc(c.name)}</h1><div class="sub">${esc(c.short)}</div></div>
<div class="tile">${icon(c.icon)}</div>
<div class="pills">${names.map((n) => `<span class="pill">${esc(n)}</span>`).join('')}</div>
<div class="count">${list.length} free ${list.length === 1 ? 'tool' : 'tools'}</div></body>`;
  const pg = await ctx.newPage(); await pg.setContent(html); await pg.screenshot({ path: path.join(out, `${c.slug}.jpg`), type: 'jpeg', quality: 88 }); await pg.close();
  console.log('wrote', `${c.slug}.jpg`, list.length, 'tools');
}
await b.close();
