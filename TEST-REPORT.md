# Test report

Only results actually observed are listed. Last full run (content, social images and blog image update): 2026-12-07, Chromium (Playwright's bundled build) on Linux, headless, against `dist/` served by `scripts/serve.js` with the real CSP (so CSP violations appear as console errors and fail the test).

## Results
| Suite | Command | Result |
|---|---|---|
| Registry validation | `npm run validate` | pass: 110 registered, 108 published, 9 categories (2 HEIC tools Blocked) |
| Unit (Vitest) | `npm test` | 155 / 155 passed (6 files: calculations, text, engines2, image, pdf, blog) |
| E2E smoke (every tool page loads, no console/CSP errors, content present) | `tests/e2e/smoke.js` | 252 / 252 |
| E2E functional (calculators, text, SEO, business, utility, developer) | `tests/e2e/functional.js` | 64 / 64 |
| E2E images | `tests/e2e/images.js` | 38 / 38 |
| E2E PDFs | `tests/e2e/pdfs.js` | 19 / 19 |
| E2E design | `tests/e2e/design.js` | 7 / 7 |
| E2E ML tools (OCR, background remover) | `tests/e2e/ml.js` | 3 / 3 |
| E2E layout: mobile menu at 320/375/390/414/768 px in light and dark, desktop nav, contact email links | `tests/e2e/layout.js` | 15 / 15 |
| E2E accessibility (axe-core, WCAG A/AA + best-practice; 16 pages x light/dark x 1280/390 px) | `tests/e2e/a11y.js` | 64 / 64 |
| SEO audit | `npm run seo-audit` | 0 errors, 0 warnings (no thin pages, no near-duplicates above 50%, og:image files exist); see SEO-AUDIT.md |
| Performance (local Chromium) | `npm run perf-check` | CLS 0-0.003; no heavy libraries loaded on page load; see SEO-AUDIT.md |
| Blog featured WebP (manual, temporary published article, since removed) | build + inspect HTML and overflow at 320/390/768/1280 px | 1200 x 630 and 900 x 500 WebP: correct width/height, `og:image`, sitemap entry, no overflow; unit tests cover invalid WebP rejection |
| HEIC tools (disabled) | `HEIC=1 node tests/e2e/ml.js` | 4 / 4 passed before the tools were disabled; not part of the current run |
| Static lint of built HTML | `npm run lint` | 126 pages, 0 errors, 0 warnings |
| Internal link check | `npm run check-links` | 6,203 references, 0 broken |

Total E2E in the current configuration: 462 / 462. The smoke total counts several checks per page.

## What "real output" means here
Tool tests do not just check that a page renders. They feed real files and verify the downloaded bytes: images are decoded again and pixels sampled; compressed files are checked against byte targets; PDFs are re-opened with pdf.js and page counts, text and drawing operators checked; ZIPs are unzipped; a real HEIC file (created with pillow-heif) is decoded and its two colours checked; OCR is checked against text drawn into an image; the background remover is checked for an opaque subject and transparent corners. Bugs found by these tests during development were fixed (see git history).

## Not tested (see KNOWN-LIMITATIONS.md)
Firefox, Safari/WebKit, real mobile devices and touch input, screen readers, Lighthouse scores and real-network performance (only local page-weight/CLS measurements were made), very large files, a live deployment, Pinterest/Open Graph validators.

## Re-running
```bash
npm run validate && npm test && npm run build && npm run lint && npm run check-links
INCLUDE_UNTESTED=1 npm run build   # only needed while a tool is still marked Testing
npm run test:e2e
```
