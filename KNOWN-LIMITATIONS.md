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
- **PDF Compressor**: "optimise" saves little on already-optimised files; "rasterise" turns text into images. Original is returned if the result is larger.
- **PDF to Word / Word to PDF**: basic text, headings and lists only; complex layouts, tables, images and fonts are not reproduced.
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
