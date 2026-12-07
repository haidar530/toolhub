// Converts a picture into the featured image for an article: 1200x630 WebP (cropped to fill), saved as public/images/blog/<slug>.webp
// Usage: npm run blog:image -- path/to/photo.jpg article-slug
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
const [input, slug] = process.argv.slice(2);
if (!input || !slug) { console.error('Usage: npm run blog:image -- path/to/picture.jpg article-slug'); process.exit(1); }
if (!fs.existsSync(input)) { console.error(`File not found: ${input}`); process.exit(1); }
const ext = path.extname(input).slice(1).toLowerCase(), mime = { jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', webp: 'image/webp', gif: 'image/gif' }[ext];
if (!mime) { console.error('Use a JPG, PNG, WebP or GIF picture.'); process.exit(1); }
const { chromium } = createRequire(import.meta.url)('playwright');
const b = await chromium.launch(); const p = await b.newPage();
const b64 = await p.evaluate(async ({ data, mime }) => {
  const bin = atob(data), u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i);
  const bmp = await createImageBitmap(new Blob([u], { type: mime })), W = 1200, H = 630, c = document.createElement('canvas'); c.width = W; c.height = H;
  const s = Math.max(W / bmp.width, H / bmp.height), w = bmp.width * s, h = bmp.height * s; c.getContext('2d').drawImage(bmp, (W - w) / 2, (H - h) / 2, w, h);
  const out = new Uint8Array(await (await new Promise((r) => c.toBlob(r, 'image/webp', 0.82))).arrayBuffer()); let str = ''; for (const x of out) str += String.fromCharCode(x); return btoa(str);
}, { data: fs.readFileSync(input).toString('base64'), mime });
await b.close();
const out = path.resolve(import.meta.dirname, '../public/images/blog', slug + '.webp'); fs.mkdirSync(path.dirname(out), { recursive: true }); fs.writeFileSync(out, Buffer.from(b64, 'base64'));
console.log(`Saved public/images/blog/${slug}.webp (${Math.round(fs.statSync(out).size / 1024)} KB, 1200x630).\nNow add to content/blog/${slug}.md:\n  imageAlt: "Describe the picture"`);
