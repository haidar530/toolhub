# SEO, UX and accessibility audit

Scope: the 108 published tool pages, 9 category pages, the home page, `/tools/`, legal/info pages and the blog system, built from this branch. All numbers below come from `npm run seo-audit`, `npm run perf-check`, the axe-core suite (`tests/e2e/a11y.js`) and the other test suites run for this change. Nothing here is estimated from third-party tools; Google Search Console data does not exist yet because the site has no search history.

## 1. How the audit was done

| Check | Tool |
|---|---|
| Titles, descriptions, H1, canonicals, Open Graph/Twitter tags, JSON-LD types, word count, inbound links, near-duplicate text | `scripts/seo-audit.js` (reads `dist/`) |
| Sitemap vs. unpublished tools, noindex pages, missing pages; `robots.txt` | `scripts/seo-audit.js` |
| Broken internal links/anchors/assets | `npm run check-links` (6,203 references) |
| HTML/CSP/inline-handler rules | `npm run lint` (126 pages) |
| Accessibility (WCAG 2.0/2.1 A and AA plus best-practice) | axe-core in Chromium, 16 pages x light/dark x 1280/390 px = 64 runs |
| Page weight, LCP, CLS | `scripts/perf-check.mjs` (Chromium, local server) |

## 2. Findings before the changes (baseline)

- 108 tool pages: 0 hard errors, but 151 warnings.
- **Thin content:** 102 of 108 pages under 250 words (average 224, range 147-365).
- **Near-duplicates:** the eight "compress image to X" pages shared up to **79%** of their 5-word phrases.
- **Weak internal linking:** 13 or more tool pages had one or no inbound internal links; several had none.
- **Titles:** 7 tool titles longer than 70 characters (up to 76), which Google truncates.
- No category structured data, no Organization data, no featured images or demos, no table of contents or categories in blog articles, no `lang`/`inLanguage`/free-access hints in WebApplication data.
- Accessibility: the first axe run passed **0 of 64** page/theme/width combinations (colour contrast, unlabeled range sliders, drop-zone name mismatch, link styling).
- Dependencies: Node requirement was loose (`>=20`) while the toolchain (vitest, jsdom, undici, pdfjs-dist) needs 22.12 or newer.

## 3. Fixes made

### Content and on-page SEO
- Every published tool page now has a unique title, description and single H1 (audit: no duplicates, no missing tags).
- Six overlong titles shortened (snippet preview, background remover, image compressor, QR generator, regex tester, unit converter). Titles now range 45-70 characters.
- Added a **"Tips for best results"** section with 2-3 specific tips for every one of the 108 tools (`src/content/tool-content/tips.js`), plus a **"More [category]" link list** after the FAQ. Average page text rose from 224 to **347 words** (range 255-718); thin pages (<250 words) fell from 102 to **0**.
- "Compress image to X" pages reworded so each states its own size target in the intro, steps, features, limits and FAQ, with one unique extra FAQ each. Each size page now also has its own preparation step, a "what to expect" paragraph and an extra FAQ (for example signature scans at 20 KB, minimum dimensions at 50 KB, photographed documents at 100 KB, WebP vs JPEG at 200 KB, batches at 500 KB, resizing first at 1 MB). Maximum similarity between any two tool pages fell from 79% to below 50% (no pair above the audit threshold).
- Category pages are titled `Free Online <Category>` and carry `CollectionPage` + `ItemList` structured data; `/tools/` carries `ItemList`; the home page carries `Organization` (name, URL, logo, contact email).
- `WebApplication` data gained `isAccessibleForFree` and `inLanguage`. No ratings, review counts, prices or other claims are emitted.
- No keyword stuffing: added text is instructions, tips and limits specific to each tool.

### Technical SEO
- Canonical URLs, Open Graph and Twitter tags present on all pages checked (0 errors).
- `sitemap.xml` lists **124 indexable URLs**: home, `/tools/`, 9 categories, 108 published tools and the info/legal pages. The two HEIC tools, `noindex` pages, the 404 page and all blog drafts are excluded. The blog index and article URLs are added only when at least one article is published.
- `robots.txt` allows crawling and points to the sitemap.
- The Blog link in the header and footer is hidden until an article is published, so visitors and crawlers are not sent to an empty section.
- Node pinned to 22 (`.nvmrc`, `.node-version`, `engines >=22.12.0`) so the supported toolchain versions run without engine warnings.

### The seven short pages
png-to-webp, png-to-pdf, remove-duplicate-lines, text-reverser, rgb-to-hex, base64-encoder and base64-decoder each got worked examples that were checked against the real tools (for example the Base64 strings and the hex values were verified in Node, and the text-reverser line-break behaviour was tested rather than assumed), extra steps, an added limitation where relevant, and 2-3 new FAQs about real confusions (hidden differences in duplicate lines, WebP larger than PNG, why Base64 output is longer, decoding errors). They now have 255 words or more.

### Social sharing images
- One original 1200 x 630 JPEG per tool category (9 files, 52-70 KB each) in `public/images/og/`, generated by `scripts/make-og-images.mjs` from the brand colours, the category icon and real tool names/counts.
- Category pages and every tool page use their category's image; the home page and other pages keep the default image. Open Graph tags now include `og:image:width`, `og:image:height` and `og:image:alt`, plus `twitter:image:alt`.
- `seo-audit` now fails if an `og:image` file referenced by a page is missing from `dist/`.
- Limitation: images are per category, not per tool.

### Visual content
- Original inline-SVG hero illustration on the home page (no external image, no extra request; also adapts to dark mode).
- Tool cards redesigned (category tag, clearer title/description hierarchy, "Open tool" call to action).
- **Genuine before/after demos** on eight image tools. They were generated by running the real tools in a browser on an original sample image (`scripts/make-demo-images.mjs`), stored as WebP with width/height and alt text in `public/images/demos/`, and the file sizes shown are the measured outputs. No stock images, no hotlinking.
- Icon bug fixed (rect-based icons rendered as dots).

### Blog system (all 15 articles remain drafts)
- Markdown files in `content/blog/` with front matter: title, description, category, tools, date, updated, featured, image, imageAlt, imageCaption, seoTitle, keywords, canonical, noindex, slug.
- Index page with featured article and category labels; article pages with featured image, category, date, reading time, auto-generated table of contents, related tools and `Article` structured data (published articles only).
- Scripts: `blog:new`, `blog:image`, `blog:check`, `blog:preview`. Owner instructions: `BLOG-GUIDE.md`.
- **Owner-supplied WebP images are supported and verified.** Drop `public/images/blog/<slug>.webp` next to the article and add `imageAlt`. The loader checks that the file is a genuine WebP (a renamed JPG is rejected with a clear message), reads its real width/height (also for images inside the article text) so pages do not shift, and emits the image in the card, the article header, `og:image` and `Article` JSON-LD. Tested end to end with a temporary published article using 1200 x 630 and 900 x 500 WebP files, with no horizontal overflow at 320, 390, 768 and 1280 px; the temporary files were removed. Drafts and scheduled articles stay out of the build and the sitemap.
- Default is draft; publication needs `draft: false` and a date; future dates are scheduled. 11 unit tests cover parsing, validation, visibility, WebP validation and Markdown rendering.

### Accessibility
- Muted text colour darkened in light mode (`#64748B` to `#56657A`); dark-mode primary lightened (`#3B82F6` to `#60A5FA`); new `--btn` colours so white text on buttons, the active segmented control and the skip link meets 4.5:1 in both themes.
- Footer links underlined; drop-zone accessible name now matches its visible text; labels added to the text-to-speech, gradient-angle and QR-size sliders; hidden `h2` ahead of the tool-card grids so heading levels do not skip.
- Result: **64/64 axe runs pass with 0 violations** after the fixes (including the best-practice rule set).

### Performance and layout
- Layout shift on desktop tool pages was 0.05-0.14 (tool UI replaced a short loader). Reserved space for the tool area; CLS is now **0-0.003** on every measured page.
- Heavy libraries (pdf.js, onnxruntime, tesseract, libheif and their wasm/model files) are **not requested** on the home page, `/tools/` or on page load of the measured tool pages; they load only when a tool needs them.

Measured with `npm run perf-check` (headless Chromium, local server, no network throttling; use for weight and layout stability, not as a real-world load prediction):

| Page | Requests | Transfer (gzip) | JS | LCP | CLS |
|---|---|---|---|---|---|
| `/` | 5 | 16 KB | 2.9 KB | about 60 ms | 0 |
| `/tools/` | 5 | 26 KB | 2.9 KB | about 50 ms | 0 |
| `/image-compressor/` | 13 | 86 KB | 12.8 KB | about 40 ms | 0 |
| `/qr-code-generator/` | 10 | 32 KB | 20.4 KB | about 40 ms | 0 |
| `/merge-pdf/` | 9 | 21 KB | 9.9 KB | about 40 ms | 0 |
| `/image-background-remover/` | 11 | 32 KB | 12.2 KB | about 50 ms | 0 |
| `/image-to-text/` | 9 | 23 KB | 11.9 KB | about 40 ms | 0 |

Cloudflare Pages Free limits: the largest file is `ort-wasm-simd-threaded.wasm` at 14.8 MB (limit 25 MiB per file); `dist/` is 41 MB across fewer than 20,000 files. No Functions, paid APIs or external scripts are used.

## 4. Test results for this change

| Suite | Result |
|---|---|
| `npm run validate` | pass (110 tools, 108 published, 9 categories) |
| `npm test` (Vitest) | 155/155 |
| `npm run lint` | 126 pages, 0 errors, 0 warnings |
| `npm run check-links` | 6,203 references, 0 broken |
| `npm run seo-audit` | 0 errors, 0 warnings (also checks that every `og:image` file exists) |
| `node tests/e2e/run.js` (smoke, functional, images, pdfs, design, ml, layout, a11y) | **462/462** |
| axe-core (inside the e2e total) | 64/64 |

## 5. Remaining issues (not fixed, stated honestly)

1. **Blog drafts are short** (138-248 words each) and were written as starting points. They need your review and expansion before publication; none are published, and no article is in the build or sitemap.
2. **Social images are per category**, not per tool, and the blog has no featured images yet (they will be added when you provide the original WebP files).
3. **Content depth is uneven:** the shortest tool pages are now 255 words. They are accurate and specific but still brief compared with the large tools; more worked examples would help over time, driven by real search queries.
4. **Sitemap has no `lastmod`** values (no honest per-page date source yet).
5. **FAQ structured data:** valid, but Google shows FAQ rich results only for a limited set of sites, so no rich result should be expected.
6. **Browser coverage:** automated tests ran in Chromium only. Firefox, Safari/WebKit and real phones have not been tested. The measured performance is local, not field data. Social previews were checked as image files and meta tags, not in the platforms' own debuggers.
7. **HEIC tools remain disabled** (`Blocked` in `tool-status.js`) and are not in the sitemap.
8. **Search Console and Bing Webmaster Tools** are not set up; indexing, queries and Core Web Vitals field data cannot be reviewed until they are. Ads remain disabled.
9. The mobile search box placeholder is truncated at 390 px ("Search tools, e.g. compress image, me..."); purely cosmetic.
10. Preview builds that include drafts (`blog:preview`) show two draft titles over 70 characters as lint warnings. They are drafts and are not part of the production build.
