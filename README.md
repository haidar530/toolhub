# ToolHubs24 (formerly ToolHub / AllToolsHub)

110 free online tools for images, PDFs, calculators, text, SEO, design, business, utilities and developers. Static pages, all processing in the visitor's browser, no sign-up, no backend, no paid services. Built for Cloudflare Pages Free.

Status: 110 tools implemented and tested in Chromium; 108 are published and the two HEIC tools are temporarily disabled (licence decision pending). **Not deployed.** See `PROGRESS.md`, `TEST-REPORT.md`, `KNOWN-LIMITATIONS.md` and `LAUNCH-CHECKLIST.md`.

## Quick start
```bash
npm ci
npm run build      # -> dist/
npm run preview    # serve dist/ locally with the production CSP
npm test           # unit tests
npm run test:e2e   # browser tests (needs the pre-installed Playwright Chromium)
```

## How it works
- `src/config/tools.registry.js` lists every tool; `tool-status.js` records implementation and test status. Navigation, sitemap, search index and pages are generated from them.
- Each tool is `src/client/tools/<slug>.js`, loaded on demand; heavy libraries (pdf.js, OCR, ONNX, libheif) load only on the pages that need them.
- Pure logic lives in `src/engines/` with unit tests.
- Page text for every tool is in `src/content/tool-content/`.
- Requires Node 22 (`.nvmrc`). Blog articles are Markdown files in `content/blog/` (see BLOG-GUIDE.md); checks: `npm run seo-audit`, `npm run perf-check`. See SEO-AUDIT.md for the latest audit.
- `node scripts/build.js` produces plain HTML, hashed assets, `sitemap.xml`, `robots.txt`, `_headers` (CSP) and the search index.

Brand and domain defaults are in `src/config/site.config.js`; change them without code via the admin Website settings and the `SITE_DOMAIN`/`SITE_URL` variables (`WEBSITE-SETTINGS.md`). Ads are off in `ads.config.js`.

## Docs
CLAUDE.md (for contributors/agents) · DEPLOYMENT.md · DOMAIN-MIGRATION.md · ADSENSE-CHECKLIST.md · LICENSES.md
