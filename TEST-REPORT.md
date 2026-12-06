# Test report

Only results actually observed are listed. Last full run: 2026-12-06, Chromium (Playwright's bundled build) on Linux, headless, against `dist/` served by `scripts/serve.js` with the real CSP (so CSP violations appear as console errors and fail the test).

## Results
| Suite | Command | Result |
|---|---|---|
| Registry validation | `npm run validate` | pass: 110 tools, 110 published, 9 categories |
| Unit (Vitest) | `npm test` | 144 / 144 passed (5 files: calculations, text, engines2, image, pdf) |
| E2E smoke (every tool page loads, no console/CSP errors, content present) | `tests/e2e/smoke.js` | 256 / 256 |
| E2E functional (calculators, text, SEO, business, utility, developer) | `tests/e2e/functional.js` | 64 / 64 |
| E2E images | `tests/e2e/images.js` | 38 / 38 |
| E2E PDFs | `tests/e2e/pdfs.js` | 19 / 19 |
| E2E design | `tests/e2e/design.js` | 7 / 7 |
| E2E ML tools (HEIC, OCR, background remover) | `tests/e2e/ml.js` | 7 / 7 |
| Static lint of built HTML | `npm run lint` | 0 errors, 7 warnings (titles over 70 characters) |
| Internal link check | `npm run check-links` | 6,132 references, 0 broken |

Total E2E: 391 / 391. The smoke total counts several checks per page.

## What "real output" means here
Tool tests do not just check that a page renders. They feed real files and verify the downloaded bytes: images are decoded again and pixels sampled; compressed files are checked against byte targets; PDFs are re-opened with pdf.js and page counts, text and drawing operators checked; ZIPs are unzipped; a real HEIC file (created with pillow-heif) is decoded and its two colours checked; OCR is checked against text drawn into an image; the background remover is checked for an opaque subject and transparent corners. Bugs found by these tests during development were fixed (see git history).

## Not tested (see KNOWN-LIMITATIONS.md)
Firefox, Safari/WebKit, real mobile devices and touch input, screen readers, Lighthouse/performance scores, very large files, a live deployment, Pinterest/Open Graph validators.

## Re-running
```bash
npm run validate && npm test && npm run build && npm run lint && npm run check-links
INCLUDE_UNTESTED=1 npm run build   # only needed while a tool is still marked Testing
npm run test:e2e
```
