**Branch:** `claude/bugfix-qa-ux` · **Run date:** 2026-12-09 · **Browser:** Chromium only (Playwright bundled build) on Linux · all totals below were observed in the final run on the final code.

## Totals
| Check | Result |
|---|---|
| `npm run validate` | 110 registered, 108 published, 9 categories; HEIC to JPG/PNG remain Blocked (not published) |
| Unit tests (`npm test`) | 213 / 213 passed (11 files) |
| E2E smoke (every page, desktop 1280 + mobile 375, no console/CSP errors, no overflow) | 252 / 252 |
| E2E functional (calculators, text, SEO, business, utility, developer) | 64 / 64 |
| E2E images | 38 / 38 |
| E2E PDFs | 24 / 24 |
| E2E design | 7 / 7 |
| E2E OCR + background remover | 3 / 3 |
| E2E QA regression | 6 / 6 |
| E2E cross-tool controls audit (new) | 108 / 108 |
| E2E layout (mobile menu 320-768 px, light/dark) | 15 / 15 |
| E2E accessibility (axe, 24 pages × light/dark × 1280/390 px) | 96 / 96 |
| **E2E total** | **613 / 613, 0 failures** |
| `npm run build` | 124 pages, 108/110 tools published, no warnings |
| `npm run lint` | 126 pages, 0 errors, 0 warnings |
| `npm run check-links` | 6,203 internal references, 0 broken |
| `npm run seo-audit` | 0 errors, 0 warnings |
| `npm audit` | 0 vulnerabilities |

Unchanged against `main`: `src/templates`, `src/config`, `scripts/build.js`, `public/` (URLs, canonicals, titles, structured data, robots, navigation). Sitemap still lists 124 URLs. Ads remain disabled (no ad script in any built page). The blog index is the only blog page built; all drafts are hidden.

## What the cross-tool audit (`tests/e2e/controls.js`) proves
- **Every published tool page** (108): every visible form control has an accessible name; every slider has a label and an editable number box whose value matches the slider.
- **24 image tools** (compressors 20 KB-1 MB, resizers, passport, rotator, all format converters, SVG to PNG, PNG to ICO, background colour changer, background remover, blur, upscaler, watermark, metadata remover): upload a sample, check result preview, original + result previews where a comparison is useful (disabled for converters, resizers, metadata remover and ICO, where it adds nothing), typing into the number box moves the slider, and **the downloaded file is byte-identical to the previewed result** (PNG to ICO is the exception by design: the preview shows its largest PNG, the download is the ICO container).
- **Image Cropper and Circle Image Cropper**: output preview is visible and non-blank, the stage is not an inner scroll box, circle corners are transparent in both the preview and the downloaded PNG, and the downloaded size equals the numbers shown.

## Calculator audit (item 1)
All 17 calculators were inspected for labels, units and result text. Findings and fixes: money fields in Loan, Mortgage, Interest, Discount and Profit Margin lacked a currency unit (added); Percentage X/Y were generic (labels now follow the chosen calculation); Square Footage dimensions did not say which unit applied (now "in the unit chosen above"). Result descriptions already carried a label, value and a formula/assumption note. Formula correctness is covered by 24 known-answer unit tests (`tests/unit/calculator-audit.test.js`) plus the scientific-calculator suite.

## Word to PDF and Unicode (item 2)
Investigated, **not implemented**: needs the MIT `@pdf-lib/fontkit` dependency plus a bundled font such as DejaVu Sans (free licence, about 760 KB; covers Latin, Greek, Hebrew, Cyrillic but not CJK, Devanagari or shaped Arabic). Adding a dependency was not permitted in this environment and changes the licence inventory, so the "?" replacement remains and is disclosed on the tool page, in the tool itself, and in KNOWN-LIMITATIONS.md. See KNOWN-LIMITATIONS.md for details and the recommended next step.

## PDF conversion disclosures (item 3)
Tool pages and the tools themselves now state: PDF Compressor (which images are recompressed, no guaranteed saving, page-image method loses selectable text), PDF to Word (tables not rebuilt, simple two-column detection only, scans need OCR), Word to PDF (standard fonts, "?" for non-Latin text, no headers/footers/columns/shapes, only PNG/JPEG images), Text to PDF (Western European characters only).

## Not performed / unresolved
- **Not tested:** Firefox, Safari/WebKit, real phones/tablets (touch tested only through Chromium pointer events), screen readers, Lighthouse, Cloudflare Pages deployment itself (the build output is static and unchanged in structure; deployment was not run, per instructions).
- **Not independently verified:** Code 128, Code 39, ITF-14 and Codabar barcodes (EAN-13, EAN-8, UPC-A were decoded back by a test decoder).
- **Rotate PDF** angle-mismatch report: not reproduced; engine verified correct, UX hardened; original cause unconfirmed.
- **Resizers, Bulk Resizer, background remover edge quality, QR tools, WiFi QR, time zone, random generators, timer, stopwatch, unit converter:** covered by existing regression tests and the new controls audit only; not otherwise re-engineered.
- **Known technical limitations** (also in KNOWN-LIMITATIONS.md): no Unicode beyond Western European in generated PDFs; PDF to Word does not rebuild tables; Word to PDF drops headers/footers/columns/shapes; PDF recompression only touches 8-bit RGB/Gray JPEGs; Blur is not a secure redaction for light settings; Background colour changer is colour matching, not AI; OCR is English only; Upscaler is interpolation, not AI; compress-to-20 KB can be impossible for detailed photos (the tool then refuses instead of exceeding the limit).
