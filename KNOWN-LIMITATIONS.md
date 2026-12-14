# Known limitations

Honest list of what the tools do **not** do, and what has not been verified.

## Verification gaps
- Tests were run in **Chromium only** (Playwright). Firefox and Safari/WebKit were **not** run. Safari in particular has different canvas, WebP-encoding and `createImageBitmap` behaviour; test before launch.
- **Touch and mobile** interaction (drag crop, signature drawing, collage) was not tested on real phones.
- Lighthouse scores, screen-reader testing and real-device performance have **not** been measured.
- Pinterest rich-pin / Open Graph validators were not run (they need a public URL).
- Search-engine indexing and AdSense approval cannot be verified before deployment.

## Tool-specific
- **Image Upscaler**: the browser's high-quality interpolation (step-wise doubling) with optional sharpening, **not AI**; it cannot invent detail.
- **Image Background Remover**: small U²-Net-P model at 320×320 input; hair, glass and cluttered scenes are imperfect.
- **Image to Text (OCR)**: English only; handwriting and low-quality photos are unreliable; layout is not preserved.
- **HEIC to JPG / HEIC to PNG: temporarily disabled** (`impl: Blocked`) until the libheif LGPL-3.0 decision is made (see LICENSES.md). Source and tests are kept. When re-enabled: some HDR / multi-image HEIC variants may not decode; first image only; metadata is dropped.
- **PDF Compressor**: the default "recompress embedded images" mode only touches 8-bit RGB/Gray JPEG images; vector/text-only or already-small PDFs may not shrink. "Optimise" saves little; "pages as images" removes selectable text. The original is returned if the result is not smaller.
- **PDF to Word**: reading order (two columns), headings, pictures, font names/sizes/bold/italic, alignment, indents, simple bullets, page size/margins and repeated header/footer are carried over (checked by round-tripping 4 test PDFs through LibreOffice: page counts matched); **tables are not rebuilt** (their text arrives as paragraphs), and text colours, borders, text boxes, symbol-font bullets, forms and exact positions are not reproduced. Scanned PDFs need OCR first.
- **Word to PDF**: a direct DOCX renderer with embedded open-licence fonts (selectable text, Unicode scripts, headers/footers/page numbers, tables, columns, images). It is not Word: automatic page breaks can differ, unbundled fonts are substituted (Calibri→Carlito etc.), and charts, SmartArt, equations, WordArt, most shapes, floating text wrap and EMF/WMF images are simplified or skipped. See docs/WORD-PDF-ENGINE-INVESTIGATION.md.
- **Compress to 20 KB / 50 KB etc.**: the tool never returns a file above the limit; detailed or noisy photos may be impossible at 20 KB without being resized, which is disclosed in the result note.
- **Blur Tool**: a light blur is not a secure way to hide faces, plates or text; the same region (as a percentage) is applied to every image in a batch.
- **Background Colour Changer**: colour-matching, not AI; gradients, shadows and busy backgrounds will not be separated cleanly.
- **Barcode Generator**: EAN-13, EAN-8 and UPC-A output was decoded back by an independent test decoder; Code 128, Code 39, ITF-14 and Codabar rely on the JsBarcode library and the tool's input validation only.
- **Invoice / Receipt generators**: the PDF supports Latin characters only; the tool does not give tax or legal advice.
- **Sign PDF**: places an image of a signature; it is **not** a cryptographic or legally certified digital signature.
- **Passport Photo Resizer**: resizes and crops only; it does not check country rules (head size, background, etc.).
- **Speech to Text / Text to Speech**: depend on the browser's built-in speech engines (Chrome/Edge best); availability and voices vary and speech recognition may send audio to the browser vendor's service.
- **Calculators** give estimates only (loans, BMI, calories, etc.); they are not financial or medical advice.
- Large files (above roughly 100 megapixels, or very large PDFs) can exhaust browser memory; limits and error messages exist but low-memory devices may still struggle.

## Site / content
- The brand "AllToolsHub" (previously "ToolHub") is used on the current `pages.dev` address; trademark and `alltoolshub.net` domain availability have not been checked or connected.
- Legal pages (Privacy, Terms, Disclaimer) are **drafts for owner/legal review**.
- Blog: 15 articles in `content/blog/` are **drafts** (`draft:true`), noindexed and excluded from the sitemap; they have no invented author or date. Review for accuracy before publishing.
- Contact page has no form (no backend); it shows the owner's email address as a mailto link (`contactEmail` in `site.config.js`).
- Social sharing images exist per category only (not per tool); blog featured images are not supplied yet. See SEO-AUDIT.md for all remaining issues.
- Ads are disabled; consent management is not implemented.

## Unicode in Text to PDF / invoices (not implemented); done for Word to PDF
- **Word to PDF now embeds fonts** (see public/fonts/README.md). Text to PDF and the invoice generator still use the built-in Western-only fonts; the same font stack could be reused for them but has not been wired up or tested there.
- Original investigation notes (still true for those two tools):
- **Why non-Latin text becomes "?"**: pdf-lib's built-in fonts (Helvetica etc.) only cover WinAnsi (Western European) characters.
- **What it would take**: embed a TrueType font with pdf-lib, which also needs the MIT-licensed `@pdf-lib/fontkit` package (not currently a dependency). A free candidate is **DejaVu Sans** (Bitstream Vera licence: free to embed and redistribute, keep the licence notice; about 760 KB, lazy-loadable only on the PDF-writing tools). Checked on this machine: it covers Basic Latin, Greek and Hebrew letters, and (by its published coverage) Cyrillic and unshaped Arabic; it does **not** cover CJK, Devanagari or emoji, and Arabic/Indic text would need shaping that pdf-lib does not do. Inter (SIL OFL) covers Latin/Greek/Cyrillic only.
- **Why it was not done here**: it needs a new runtime dependency and a bundled font file, which changes the zero-cost licence inventory (LICENSES.md) and download size; installing a new package was not permitted in this environment. Recommended next step if you want it: approve `@pdf-lib/fontkit` + DejaVu Sans (Latin/Greek/Cyrillic/Hebrew) and keep the "?" disclosure for CJK/Arabic/Indic.
