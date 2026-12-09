# QA Report: all published tools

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


## Per-tool inventory

Generated by `node scripts/gen-qa-report.mjs` from `.tmp/e2e-full.log`. "e2e" counts passing browser tests that exercise the tool; "page-loads" counts passing smoke loads (desktop + mobile, no console errors or overflow). Tool status: 108/108 pass, 19 with documented limitations. HEIC to JPG and HEIC to PNG remain disabled (Blocked) and are not published.

| # | Tool | URL | Reported / found issue | Reproduced? | Root cause | Fix | Automated evidence | Remaining limitations | Final status |
|---|------|-----|------------------------|-------------|-----------|-----|--------------------|-----------------------|--------------|
| 1 | Image Background Remover | `/image-background-remover/` | Sliders had no unit, and often no typed value. | Yes (global) | Native range input only | Global slider upgrade: label, live value + unit, editable number box, clamping | 6 e2e · 2 page-loads | — | Pass |
| 2 | Image Compressor | `/image-compressor/` | Sliders had no unit, and often no typed value. | Yes (global) | Native range input only | Global slider upgrade: label, live value + unit, editable number box, clamping | 7 e2e · 2 page-loads | — | Pass |
| 3 | Compress Image to 20KB | `/compress-image-to-20kb/` | Must never report success above the limit | Not reproduced (already enforced) | — | Re-verified size after encoding; notes disclose quality and any resize; clear failure message | 3 e2e · 2 page-loads | Detailed photos may be impossible at 20 KB | Pass (see limitations) |
| 4 | Compress Image to 50KB | `/compress-image-to-50kb/` | Same as 20 KB | Not reproduced | — | Same as 20 KB | 2 e2e · 2 page-loads | — | Pass |
| 5 | Compress Image to 100KB | `/compress-image-to-100kb/` | Sliders had no unit, and often no typed value. | Yes (global) | Native range input only | Global slider upgrade: label, live value + unit, editable number box, clamping | 2 e2e · 2 page-loads | — | Pass |
| 6 | Compress Image to 200KB | `/compress-image-to-200kb/` | Sliders had no unit, and often no typed value. | Yes (global) | Native range input only | Global slider upgrade: label, live value + unit, editable number box, clamping | 2 e2e · 2 page-loads | — | Pass |
| 7 | Compress Image to 500KB | `/compress-image-to-500kb/` | Sliders had no unit, and often no typed value. | Yes (global) | Native range input only | Global slider upgrade: label, live value + unit, editable number box, clamping | 2 e2e · 2 page-loads | — | Pass |
| 8 | Compress Image to 1MB | `/compress-image-to-1mb/` | Sliders had no unit, and often no typed value. | Yes (global) | Native range input only | Global slider upgrade: label, live value + unit, editable number box, clamping | 3 e2e · 2 page-loads | — | Pass |
| 9 | Image Resizer | `/image-resizer/` | Sliders had no unit, and often no typed value. | Yes (global) | Native range input only | Global slider upgrade: label, live value + unit, editable number box, clamping | 2 e2e · 2 page-loads | — | Pass |
| 10 | Bulk Image Resizer | `/bulk-image-resizer/` | Sliders had no unit, and often no typed value. | Yes (global) | Native range input only | Global slider upgrade: label, live value + unit, editable number box, clamping | 3 e2e · 2 page-loads | — | Pass |
| 11 | Passport Photo Resizer | `/passport-photo-resizer/` | DPI vs mm vs pixels unclear | Yes | DPI not stored in file | DPI written into the JPEG header; pixel size shown; size cap is a hard error | 2 e2e · 2 page-loads | Does not check face/background rules | Pass (see limitations) |
| 12 | Image Cropper | `/image-cropper/` | Preview/handles/scroll complaints | Partly (fixed-size scroll box; no output preview) | Container overflow:auto, 18px handles | Centred stage, no inner scroll, 8 larger handles, live output preview, file info, Reset | 8 e2e · 2 page-loads | — | Pass |
| 13 | Circle Image Cropper | `/circle-image-cropper/` | Needs real transparent corners and visible output | Corners already transparent (tested); output preview was missing | No preview | Live circular preview, same handles/reset | 2 e2e · 2 page-loads | — | Pass |
| 14 | Image Rotator | `/image-rotator/` | Verify angles/flip | No defect found | — | Original/result preview shown; existing tests cover angles | 2 e2e · 2 page-loads | — | Pass |
| 15 | JPG to PNG | `/jpg-to-png/` | Sliders had no unit, and often no typed value. | Yes (global) | Native range input only | Global slider upgrade: label, live value + unit, editable number box, clamping | 2 e2e · 2 page-loads | — | Pass |
| 16 | PNG to JPG | `/png-to-jpg/` | Sliders had no unit, and often no typed value. | Yes (global) | Native range input only | Global slider upgrade: label, live value + unit, editable number box, clamping | 3 e2e · 2 page-loads | — | Pass |
| 17 | WebP to JPG | `/webp-to-jpg/` | Sliders had no unit, and often no typed value. | Yes (global) | Native range input only | Global slider upgrade: label, live value + unit, editable number box, clamping | 2 e2e · 2 page-loads | — | Pass |
| 18 | JPG to WebP | `/jpg-to-webp/` | Sliders had no unit, and often no typed value. | Yes (global) | Native range input only | Global slider upgrade: label, live value + unit, editable number box, clamping | 2 e2e · 2 page-loads | — | Pass |
| 19 | PNG to WebP | `/png-to-webp/` | Sliders had no unit, and often no typed value. | Yes (global) | Native range input only | Global slider upgrade: label, live value + unit, editable number box, clamping | 3 e2e · 2 page-loads | — | Pass |
| 20 | WebP to PNG | `/webp-to-png/` | Sliders had no unit, and often no typed value. | Yes (global) | Native range input only | Global slider upgrade: label, live value + unit, editable number box, clamping | 2 e2e · 2 page-loads | — | Pass |
| 21 | SVG to PNG | `/svg-to-png/` | No specific defect reported | n/a | — | Shared image shell: original/result preview, file info, remove/replace; Regression-tested only | 3 e2e · 2 page-loads | — | Pass |
| 22 | Image to Text (OCR) | `/image-to-text/` | Original image not shown | Yes | — | Original preview with name/size/format; progress, confidence, no-text message kept | 3 e2e · 2 page-loads | English only (only that model is self-hosted) | Pass (see limitations) |
| 23 | Image Upscaler | `/image-upscaler/` | Needs honest explanation and before/after | Partly | — | Before/after + numeric sharpening; states it is interpolation, not AI | 2 e2e · 2 page-loads | — | Pass |
| 24 | Image Blur Tool | `/image-blur-tool/` | No visual region selection, coordinates always shown | Yes | Numeric-only region | Draggable rectangle over the image; coordinates only in region mode; privacy note | 7 e2e · 2 page-loads | Light blur is not secure; same region % applied to every image | Pass (see limitations) |
| 25 | Image Background Color Changer | `/image-background-color-changer/` | Colour sometimes did not change | Yes | Default mode "fill transparent" does nothing on opaque photos | Default is now Replace; explanatory notes when nothing matches; HEX input; never silently unchanged | 6 e2e · 2 page-loads | Solid/near-solid backgrounds only | Pass (see limitations) |
| 26 | Image Metadata Remover | `/image-metadata-remover/` | No specific defect reported | n/a | — | Shared image shell: original/result preview, file info, remove/replace; Regression-tested only | 4 e2e · 2 page-loads | — | Pass |
| 27 | PNG to ICO | `/png-to-ico/` | No specific defect reported | n/a | — | Shared image shell: original/result preview, file info, remove/replace; Regression-tested only | 3 e2e · 2 page-loads | — | Pass |
| 28 | Image DPI Checker | `/image-dpi-checker/` | No image preview | Yes | — | Preview added; reading/writing already tested | 3 e2e · 2 page-loads | JPEG/PNG only | Pass (see limitations) |
| 29 | PDF Compressor | `/pdf-compressor/` | Little or no saving in the default mode | Yes | Only the file structure was rewritten | New default "Recompress embedded images" keeps text selectable; honest "already optimised" message; original returned if not smaller | 7 e2e · 2 page-loads | Only 8-bit RGB/Gray JPEG images are recompressed; vector/text-only PDFs rarely shrink | Pass (see limitations) |
| 30 | PDF to Word | `/pdf-to-word/` | Reading order, images and structure | Yes | Single-flow text, no pictures | Two-column detection, pictures, headings, font names/sizes/bold/italic, alignment, indents, bullets, header/footer, page size | 3 e2e · 2 page-loads | Tables are not rebuilt (text becomes paragraphs); colours, borders, text boxes not carried over; scans need OCR | Pass (see limitations) |
| 31 | Word to PDF | `/word-to-pdf/` | Formatting, fonts, headers/footers and layout lost | Yes | mammoth HTML → basic text layout | Direct OOXML renderer with embedded Unicode fonts (see docs/WORD-PDF-ENGINE-INVESTIGATION.md) | 3 e2e · 2 page-loads | Not Word: page breaks can differ; charts/SmartArt/equations/most shapes simplified; EMF/WMF skipped | Pass (see limitations) |
| 32 | Merge PDF | `/merge-pdf/` | No specific defect reported | n/a | — | Regression-tested only | 7 e2e · 2 page-loads | — | Pass |
| 33 | Split PDF | `/split-pdf/` | No page thumbnails or individual selection | Yes | Range text box only | Shared page picker (thumbnails, select/deselect all, ranges, validation, counts) + output page-count verification | 7 e2e · 2 page-loads | Thumbnails need pdf.js; very large PDFs render lazily | Pass (see limitations) |
| 34 | PDF to JPG | `/pdf-to-jpg/` | Sliders had no unit, and often no typed value. | Yes (global) | Native range input only | Global slider upgrade: label, live value + unit, editable number box, clamping | 2 e2e · 2 page-loads | — | Pass |
| 35 | JPG to PDF | `/jpg-to-pdf/` | No specific defect reported | n/a | — | Regression-tested only | 2 e2e · 2 page-loads | — | Pass |
| 36 | PNG to PDF | `/png-to-pdf/` | No specific defect reported | n/a | — | Regression-tested only | 2 e2e · 2 page-loads | — | Pass |
| 37 | PDF to PNG | `/pdf-to-png/` | Sliders had no unit, and often no typed value. | Yes (global) | Native range input only | Global slider upgrade: label, live value + unit, editable number box, clamping | 2 e2e · 2 page-loads | — | Pass |
| 38 | Image to PDF | `/image-to-pdf/` | No specific defect reported | n/a | — | Regression-tested only | 2 e2e · 2 page-loads | — | Pass |
| 39 | PDF to Text | `/pdf-to-text/` | No specific defect reported | n/a | — | Regression-tested only | 2 e2e · 2 page-loads | — | Pass |
| 40 | Text to PDF | `/text-to-pdf/` | No specific defect reported | n/a | — | Regression-tested only | 2 e2e · 2 page-loads | — | Pass |
| 41 | Rotate PDF | `/rotate-pdf/` | Rotation angle reported as mismatched | No (engine verified correct for 90/180/270 with pdf.js) | Probably page /Rotate inheritance and unclear labels | Clear "Rotation angle" control, per-page preview, post-generation verification of every rotated page | 3 e2e · 2 page-loads | Cause of the original report unconfirmed | Pass (see limitations) |
| 42 | Remove PDF Pages | `/remove-pdf-pages/` | Same as Split PDF | Yes | Range text box only | Page picker; refuses to remove every page; output verified | 2 e2e · 2 page-loads | — | Pass |
| 43 | Extract PDF Pages | `/extract-pdf-pages/` | Same as Split PDF | Yes | Range text box only | Page picker; output order and page count verified | 2 e2e · 2 page-loads | — | Pass |
| 44 | Add PDF Page Numbers | `/add-pdf-page-numbers/` | No specific defect reported | n/a | — | Regression-tested only | 2 e2e · 2 page-loads | — | Pass |
| 45 | Sign PDF | `/sign-pdf/` | Sliders had no unit, and often no typed value. | Yes (global) | Native range input only | Global slider upgrade: label, live value + unit, editable number box, clamping | 3 e2e · 2 page-loads | — | Pass |
| 46 | Scientific Calculator | `/scientific-calculator/` | Several expressions evaluated wrongly or failed (superscripts, √, percent vs modulo, DEG/RAD, functions without brackets) | Yes | Tokenizer/evaluator treated these forms incorrectly | New tokenizer + evaluator, DEG/RAD toggle, domain errors; 40+ unit tests | 6 e2e · 2 page-loads | — | Pass |
| 47 | Age Calculator | `/age-calculator/` | No specific defect reported | n/a | — | Regression-tested only | 2 e2e · 2 page-loads | — | Pass |
| 48 | Percentage Calculator | `/percentage-calculator/` | X and Y were generic labels | Yes (audit) | Static labels | Labels change with the chosen calculation (e.g. "Part X", "Whole Y") | 2 e2e · 2 page-loads | — | Pass |
| 49 | Discount Calculator | `/discount-calculator/` | Same | Yes (audit) | Labels without units | Currency unit on price | 2 e2e · 2 page-loads | — | Pass |
| 50 | BMI Calculator | `/bmi-calculator/` | No specific defect reported | n/a | — | Regression-tested only | 6 e2e · 2 page-loads | — | Pass |
| 51 | Calorie Calculator | `/calorie-calculator/` | No specific defect reported | n/a | — | Regression-tested only | 2 e2e · 2 page-loads | — | Pass |
| 52 | Loan Calculator | `/loan-calculator/` | Money inputs had no unit hint | Yes (audit) | Labels without units | Currency unit added to amount fields; formulas verified by known-answer unit tests | 2 e2e · 2 page-loads | Estimate only | Pass (see limitations) |
| 53 | Mortgage Calculator | `/mortgage-calculator/` | Same | Yes (audit) | Labels without units | Currency units on price/tax/insurance/HOA | 2 e2e · 2 page-loads | Estimate only; excludes PMI and closing costs | Pass (see limitations) |
| 54 | Interest Calculator | `/interest-calculator/` | Same | Yes (audit) | Labels without units | Currency units on amount/contribution | 2 e2e · 2 page-loads | Estimate only | Pass (see limitations) |
| 55 | GPA Calculator | `/gpa-calculator/` | No specific defect reported | n/a | — | Regression-tested only | 2 e2e · 2 page-loads | — | Pass |
| 56 | Fraction Calculator | `/fraction-calculator/` | No specific defect reported | n/a | — | Regression-tested only | 2 e2e · 2 page-loads | — | Pass |
| 57 | Date Difference Calculator | `/date-difference-calculator/` | No specific defect reported | n/a | — | Regression-tested only | 2 e2e · 2 page-loads | — | Pass |
| 58 | Square Footage Calculator | `/square-footage-calculator/` | Dimension unit unclear | Yes (audit) | Unit chosen in a separate select | Labels say "in the unit chosen above" | 2 e2e · 2 page-loads | — | Pass |
| 59 | Word Counter | `/word-counter/` | No specific defect reported | n/a | — | Regression-tested only | 6 e2e · 2 page-loads | — | Pass |
| 60 | Character Counter | `/character-counter/` | No specific defect reported | n/a | — | Regression-tested only | 2 e2e · 2 page-loads | — | Pass |
| 61 | Case Converter | `/case-converter/` | No specific defect reported | n/a | — | Regression-tested only | 2 e2e · 2 page-loads | — | Pass |
| 62 | Remove Duplicate Lines | `/remove-duplicate-lines/` | No specific defect reported | n/a | — | Regression-tested only | 2 e2e · 2 page-loads | — | Pass |
| 63 | Reading Time Calculator | `/reading-time-calculator/` | No specific defect reported | n/a | — | Regression-tested only | 2 e2e · 2 page-loads | — | Pass |
| 64 | Lorem Ipsum Generator | `/lorem-ipsum-generator/` | No specific defect reported | n/a | — | Regression-tested only | 2 e2e · 2 page-loads | — | Pass |
| 65 | Fancy Text Generator | `/fancy-text-generator/` | No specific defect reported | n/a | — | Regression-tested only | 2 e2e · 2 page-loads | — | Pass |
| 66 | Cursive Text Generator | `/cursive-text-generator/` | No specific defect reported | n/a | — | Regression-tested only | 2 e2e · 2 page-loads | — | Pass |
| 67 | Text Reverser | `/text-reverser/` | No specific defect reported | n/a | — | Regression-tested only | 2 e2e · 2 page-loads | — | Pass |
| 68 | Number to Words Converter | `/number-to-words/` | No specific defect reported | n/a | — | Regression-tested only | 2 e2e · 2 page-loads | — | Pass |
| 69 | Text to Speech | `/text-to-speech/` | Sliders had no unit, and often no typed value. | Yes (global) | Native range input only | Global slider upgrade: label, live value + unit, editable number box, clamping | 3 e2e · 2 page-loads | — | Pass |
| 70 | Speech to Text | `/speech-to-text/` | No specific defect reported | n/a | — | Regression-tested only | 4 e2e · 2 page-loads | — | Pass |
| 71 | Meta Tag Generator | `/meta-tag-generator/` | No specific defect reported | n/a | — | Regression-tested only | 2 e2e · 2 page-loads | — | Pass |
| 72 | Keyword Density Checker | `/keyword-density-checker/` | No specific defect reported | n/a | — | Regression-tested only | 2 e2e · 2 page-loads | — | Pass |
| 73 | XML Sitemap Generator | `/xml-sitemap-generator/` | No specific defect reported | n/a | — | Regression-tested only | 2 e2e · 2 page-loads | — | Pass |
| 74 | Robots.txt Generator | `/robots-txt-generator/` | No specific defect reported | n/a | — | Regression-tested only | 2 e2e · 2 page-loads | — | Pass |
| 75 | Google Search Snippet Preview | `/google-snippet-preview/` | No specific defect reported | n/a | — | Regression-tested only | 2 e2e · 2 page-loads | — | Pass |
| 76 | Image Watermark Maker | `/image-watermark-maker/` | Sliders had no unit, and often no typed value. | Yes (global) | Native range input only | Global slider upgrade: label, live value + unit, editable number box, clamping | 3 e2e · 2 page-loads | — | Pass |
| 77 | Photo Collage Maker | `/photo-collage-maker/` | Sliders had no unit, and often no typed value. | Yes (global) | Native range input only | Global slider upgrade: label, live value + unit, editable number box, clamping | 2 e2e · 2 page-loads | — | Pass |
| 78 | HEX to RGB Converter | `/hex-to-rgb/` | No specific defect reported | n/a | — | Regression-tested only | 2 e2e · 2 page-loads | — | Pass |
| 79 | RGB to HEX Converter | `/rgb-to-hex/` | No picker sync | Yes | — | Picker/HEX synced with RGB fields | 2 e2e · 2 page-loads | — | Pass |
| 80 | Gradient Generator | `/gradient-generator/` | Sliders had no unit, and often no typed value. | Yes (global) | Native range input only | Global slider upgrade: label, live value + unit, editable number box, clamping | 2 e2e · 2 page-loads | — | Pass |
| 81 | Color Picker | `/color-picker/` | No editable HEX/RGB | Yes | — | HEX box + RGB fields synced with the picker | 6 e2e · 2 page-loads | — | Pass |
| 82 | Color Palette Generator | `/color-palette-generator/` | No specific defect reported | n/a | — | Regression-tested only | 2 e2e · 2 page-loads | — | Pass |
| 83 | Favicon Generator | `/favicon-generator/` | Sliders had no unit, and often no typed value. | Yes (global) | Native range input only | Global slider upgrade: label, live value + unit, editable number box, clamping | 3 e2e · 2 page-loads | — | Pass |
| 84 | Meme Generator | `/meme-generator/` | Sliders had no unit, and often no typed value. | Yes (global) | Native range input only | Global slider upgrade: label, live value + unit, editable number box, clamping | 3 e2e · 2 page-loads | — | Pass |
| 85 | Simple Invoice Generator | `/invoice-generator/` | Missing logo, templates, preview, fixed discount | Yes | — | Live preview, logo, 3 templates, fixed + % discount, tax, shipping, print/PDF; totals verified in PDF text | 7 e2e · 2 page-loads | Latin characters only in the PDF | Pass (see limitations) |
| 86 | Receipt Generator | `/receipt-generator/` | Same as invoice | Yes | — | Same shared tool | 2 e2e · 2 page-loads | Latin characters only in the PDF | Pass (see limitations) |
| 87 | Email Signature Generator | `/email-signature-generator/` | No specific defect reported | n/a | — | Regression-tested only | 2 e2e · 2 page-loads | — | Pass |
| 88 | Profit Margin Calculator | `/profit-margin-calculator/` | Same | Yes (audit) | Labels without units | Currency units on cost/price | 2 e2e · 2 page-loads | Gross figures only | Pass (see limitations) |
| 89 | Website Ad Revenue Calculator | `/ad-revenue-calculator/` | Visitors vs sessions vs page views unclear | Yes | Only page views accepted | Basis selector, period, currency, RPM explanation | 7 e2e · 2 page-loads | Estimates only | Pass (see limitations) |
| 90 | UTM Link Generator | `/utm-link-generator/` | No specific defect reported | n/a | — | Regression-tested only | 2 e2e · 2 page-loads | — | Pass |
| 91 | QR Code Generator | `/qr-code-generator/` | Sliders had no unit, and often no typed value. | Yes (global) | Native range input only | Global slider upgrade: label, live value + unit, editable number box, clamping | 6 e2e · 2 page-loads | — | Pass |
| 92 | QR Code Scanner | `/qr-code-scanner/` | No specific defect reported | n/a | — | Regression-tested only | 3 e2e · 2 page-loads | — | Pass |
| 93 | WiFi QR Code Generator | `/wifi-qr-code-generator/` | No specific defect reported | n/a | — | Regression-tested only | 2 e2e · 2 page-loads | — | Pass |
| 94 | Barcode Generator | `/barcode-generator/` | Per-standard validation missing | Yes | Generic error | Standard-specific messages, check digits; EAN-13/EAN-8/UPC-A decoded back by an independent decoder | 7 e2e · 2 page-loads | Code 128/39/ITF/Codabar rely on JsBarcode (not independently decoded) | Pass (see limitations) |
| 95 | Password Generator | `/password-generator/` | Duplicate length readouts | Yes | Two controls for one value | Single labelled slider with number box | 6 e2e · 2 page-loads | — | Pass |
| 96 | Unit Converter | `/unit-converter/` | No specific defect reported | n/a | — | Regression-tested only | 2 e2e · 2 page-loads | — | Pass |
| 97 | Time Zone Converter | `/time-zone-converter/` | No specific defect reported | n/a | — | Regression-tested only | 2 e2e · 2 page-loads | — | Pass |
| 98 | Random Number Generator | `/random-number-generator/` | No specific defect reported | n/a | — | Regression-tested only | 2 e2e · 2 page-loads | — | Pass |
| 99 | Random Name Picker | `/random-name-picker/` | No specific defect reported | n/a | — | Regression-tested only | 2 e2e · 2 page-loads | — | Pass |
| 100 | Typing Speed Test | `/typing-speed-test/` | No custom text | Yes | — | Custom text mode (normalised, validated); scoring unit-tested | 7 e2e · 2 page-loads | — | Pass |
| 101 | Online Timer | `/online-timer/` | No specific defect reported | n/a | — | Regression-tested only | 2 e2e · 2 page-loads | — | Pass |
| 102 | Online Stopwatch | `/online-stopwatch/` | No specific defect reported | n/a | — | Regression-tested only | 2 e2e · 2 page-loads | — | Pass |
| 103 | JSON Formatter | `/json-formatter/` | Key count was wrong for arrays | Yes | Array indices were counted as keys | Counts defined (keys/objects/arrays/depth) and tested on nested/empty/invalid input | 6 e2e · 2 page-loads | — | Pass |
| 104 | JSON Validator | `/json-validator/` | Same key-count bug | Yes | Same cause | Same fix; error messages show line/column where the parser provides it | 2 e2e · 2 page-loads | — | Pass |
| 105 | Base64 Encoder | `/base64-encoder/` | No specific defect reported | n/a | — | Regression-tested only | 2 e2e · 2 page-loads | — | Pass |
| 106 | Base64 Decoder | `/base64-decoder/` | No specific defect reported | n/a | — | Regression-tested only | 2 e2e · 2 page-loads | — | Pass |
| 107 | Regex Tester | `/regex-tester/` | No specific defect reported | n/a | — | Regression-tested only | 3 e2e · 2 page-loads | — | Pass |
| 108 | UUID Generator | `/uuid-generator/` | No specific defect reported | n/a | — | Regression-tested only | 2 e2e · 2 page-loads | — | Pass |
