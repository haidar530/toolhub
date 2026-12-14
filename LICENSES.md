# Third-party licences

Versions are the ones in `package-lock.json`. Verified from each package's `package.json` on the date of the build; **the owner should re-check before launch** (this is not legal advice).

## Shipped to visitors (bundled or self-hosted)

| Component | Version | Licence | Used for | Notes |
|---|---|---|---|---|
| pdf-lib | 1.17.1 | MIT | PDF merge, split, edit, create | |
| pdfjs-dist (pdf.js) | 6.5.438 | Apache-2.0 | PDF rendering and text extraction; worker self-hosted | |
| fflate | 0.8.3 | MIT | ZIP downloads | |
| qrcode | 1.5.4 | MIT | QR code generation | |
| jsQR | 1.4.0 | Apache-2.0 | QR scanning | |
| JsBarcode | 3.12.3 | MIT | Barcode generation | |
| docx | 9.16.2 | MIT | PDF to Word (.docx writer) | |
| @pdf-lib/fontkit | 1.1.1 | MIT | Embeds TrueType/OpenType fonts (subsetting, shaping) for Word to PDF | |
| regenerator-runtime | 0.14.1 | MIT | Required by fontkit's Indic shaper | |
| Bundled fonts (`public/fonts/`) | see `public/fonts/README.md` | SIL OFL 1.1 (Carlito, Caladea, Liberation, Noto Sans); Bitstream Vera licence (DejaVu) | Word to PDF text rendering | self-hosted, fetched on demand, 12 MB total |
| tesseract.js | 7.0.0 | Apache-2.0 | OCR (Image to Text) | worker self-hosted |
| tesseract.js-core | 7.0.0 | Apache-2.0 | OCR engine compiled to WebAssembly | self-hosted |
| @tesseract.js-data/eng (`4.0.0_best_int`) | 1.0.0 | MIT (package); Tesseract English model is Apache-2.0 | English OCR model | self-hosted |
| onnxruntime-web | 1.31.1 | MIT | Runs the background-removal model | WASM runtime self-hosted |
| U²-Net-P (`u2netp.onnx`, 4.57 MB) | – | Apache-2.0 (model by Qin et al.) | Image Background Remover | downloaded from the rembg v0.0.0 release; SHA-256 `309c8469258dda742793dce0ebea8e6dd393174f89934733ecc8b14c76f4ddd8`. Check the model's training-data terms before commercial launch. |
| **libheif-js** | 1.23.5 | **LGPL-3.0** | HEIC to JPG / PNG | **Tools temporarily disabled** pending the decision below |
| lucide-static icons | 1.88.0 | ISC | Inline icons | |

### LGPL note (libheif-js)
libheif is licensed under the LGPL-3.0. It is loaded only on the two HEIC tool pages, as a separate lazily loaded chunk, and is not modified. LGPL obligations (license notice, and allowing users to replace the library) are generally easier to satisfy for a separately loadable chunk, but the build bundles and minifies it with esbuild. Before launch the owner should either (a) accept this after legal review, (b) add the LGPL text and a source/relinking notice to the site, or (c) keep them disabled. They are currently option (c): `impl: Blocked` in `src/config/tool-status.js`, so they are not built or published and libheif-js is not shipped. To re-enable, set `impl: Implemented` and run `HEIC=1 node tests/e2e/ml.js`. The HEIC format itself involves HEVC patents; the library is widely used for this purpose but the owner should be aware of that.

## Development only (not shipped)
axe-core (MPL-2.0, accessibility tests only, never shipped), esbuild 0.28.2 (MIT), vitest 5.1.2 (MIT), jsdom 31.0.1 (MIT), Playwright (Apache-2.0, pre-installed, used by tests and `scripts/make-brand-assets.mjs`).

## Deliberately avoided
- RMBG-1.4 / RMBG-2.0 models (non-commercial or restricted licences).
- `@imgly/background-removal` (AGPL-3.0).
- Any CDN-hosted runtime: everything above is served from this site (CSP `default-src 'self'`).

## Fonts and images
The site uses the system font stack; no web fonts are downloaded. Logo and brand images are generated from `site.config.js` and are placeholders for the current "AllToolsHub" name.
