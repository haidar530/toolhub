// Generates the PNG brand images from site.config.js using the pre-installed Playwright Chromium.
// Run `node scripts/make-brand-assets.mjs` after changing the brand name or tagline; commit the PNGs.
import { createRequire } from 'node:module';
import fs from 'node:fs';
import path from 'node:path';
import { site } from '../src/config/site.config.js';
const { chromium } = createRequire(import.meta.url)('playwright');
const out = path.resolve(import.meta.dirname, '../public/images');
const dataUri = (f) => 'data:image/png;base64,' + fs.readFileSync(path.resolve(import.meta.dirname, '../public', f)).toString('base64');
const logoImg = (w) => `<img src="${dataUri('images/brand/toolhubs24-logo.png')}" style="width:${w}px;display:block" alt="">`;
const mark = '<svg viewBox="0 0 64 64" width="100%" height="100%"><rect width="64" height="64" rx="14" fill="#2563EB"/><path d="M18 22h28M18 32h28M18 42h18" stroke="#fff" stroke-width="5" stroke-linecap="round"/></svg>';
const css = 'body{margin:0;font-family:system-ui,-apple-system,"Segoe UI",Roboto,Helvetica,Arial,sans-serif;color:#0f172a}';
const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');
const pages = {
  'og-default.jpg': { w: 1200, h: 630, scale: 1, html: `<body style="width:1200px;height:630px;background:linear-gradient(135deg,#eff6ff,#dbeafe);display:flex;align-items:center;padding:0 90px;box-sizing:border-box"><div style="max-width:1020px"><div>${logoImg(760)}</div><div style="font-size:42px;color:#334155;margin-top:34px;max-width:900px">${esc(site.tagline)}</div><div style="font-size:30px;color:#2563eb;margin-top:28px;font-weight:600">100+ tools · No sign-up · Private in your browser</div></div></body>` },
  'pin-default.png': { w: 1000, h: 1500, scale: 1, html: `<body style="width:1000px;height:1500px;background:linear-gradient(170deg,#2563eb,#1e3a8a);display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;color:#fff;padding:0 80px;box-sizing:border-box"><div style="background:#fff;border-radius:50px;padding:50px 40px">${logoImg(820)}</div><div style="font-size:60px;margin-top:30px;line-height:1.25;opacity:.95">${esc(site.tagline)}</div><div style="font-size:42px;margin-top:80px;background:#fff;color:#1e3a8a;padding:22px 50px;border-radius:60px;font-weight:700">100+ free tools</div></body>` },
  'apple-touch-icon.png': { w: 180, h: 180, scale: 1, html: `<body style="width:180px;height:180px;background:#fff;display:grid;place-items:center"><img src="${dataUri('images/brand/toolhubs24-icon-192.png')}" style="width:150px;height:150px" alt=""></body>` },
};
const b = await chromium.launch(); const ctx = await b.newContext();
for (const [name, p] of Object.entries(pages)) { const pg = await ctx.newPage(); await pg.setViewportSize({ width: p.w, height: p.h }); await pg.setContent(`<style>${css}</style>${p.html}`); await pg.screenshot({ path: path.join(out, name), clip: { x: 0, y: 0, width: p.w, height: p.h }, ...(name.endsWith('.jpg') ? { type: 'jpeg', quality: 90 } : {}) }); /* the default social image is a JPEG, much smaller than a PNG */ console.log('wrote', name); await pg.close(); }
await b.close();
