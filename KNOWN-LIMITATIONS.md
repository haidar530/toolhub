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
- **PDF to Word**: reading order (two columns), headings and pictures are carried over; **tables are not rebuilt** (their text arrives as paragraphs), and fonts, colours, forms and exact layout are not reproduced. Scanned PDFs need OCR first.
- **Word to PDF**: text, headings, lists, bordered tables, PNG/JPEG images and manual page breaks are supported; the PDF uses standard fonts (non-Latin characters become "?"), and headers/footers, columns, text boxes, shapes and automatic page layout are not reproduced.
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
- Brand "ToolHub" is **temporary**; trademark availability has not been checked.
- Legal pages (Privacy, Terms, Disclaimer) are **drafts for owner/legal review**.
- Blog: 15 articles in `content/blog/` are **drafts** (`draft:true`), noindexed and excluded from the sitemap; they have no invented author or date. Review for accuracy before publishing.
- Contact page has no form (no backend); it shows the owner's email address as a mailto link (`contactEmail` in `site.config.js`).
- Social sharing images exist per category only (not per tool); blog featured images are not supplied yet. See SEO-AUDIT.md for all remaining issues.
- Ads are disabled; consent management is not implemented.
