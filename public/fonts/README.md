# Bundled fonts (Word → PDF, Text to PDF, Invoice and Receipt generators)

Fetched by the browser from `/fonts/…` on demand when a document needs them (Word to PDF always for its fonts; Text to PDF, Invoice and Receipt only when the text contains characters outside the standard Western set); embedded into the generated PDF as subsets. Nothing is sent anywhere.

| Files | Family | Source | Licence | Used for |
|---|---|---|---|---|
| Carlito-* | Carlito 1.104 | Debian `fonts-crosextra-carlito` | SIL OFL 1.1 | metric-compatible stand-in for Calibri |
| Caladea-* | Caladea 1.001 | Debian `fonts-crosextra-caladea` | SIL OFL 1.1 | metric-compatible stand-in for Cambria |
| LiberationSans/Serif/Mono-* | Liberation 2.1.x | Debian `fonts-liberation2` | SIL OFL 1.1 | metric-compatible stand-ins for Arial, Times New Roman, Courier New; default fallback |
| DejaVuSans-*, DejaVuSerif-* | DejaVu 2.37 | Debian `fonts-dejavu-core` | Bitstream Vera licence (free) | symbols, Greek/Cyrillic fallback, Georgia/Verdana stand-in |
| NotoSans-{Arabic,Hebrew,Devanagari,Thai}-{400,700}.woff, NotoSansSC-400.woff | Noto Sans (subsets) | npm `@fontsource/noto-sans-{arabic 5.3.1, hebrew 5.3.1, thai 5.3.1, devanagari 5.3.2, sc 5.3.2}` (Google Fonts builds) | SIL OFL 1.1 | non-Latin scripts and Simplified Chinese |

Licence texts are in `LICENSE-*.txt` beside the fonts. The fonts are shipped unmodified (OFL Reserved Font Names); any adjustment needed for PDF embedding is done in memory at run time (`src/engines/docx-render/fontprep.js`).
This is an engineering note, not legal advice; the owner should re-check the licences before launch.
