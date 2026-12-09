# Word ↔ PDF fidelity investigation

Branch: `claude/bugfix-qa-ux` (after PR #4). Nothing here is implemented, merged or deployed.

## Method
- Test document `complex.docx` (generated with python-docx): cover page with logo, custom fonts/sizes/colours, justified + indented paragraphs, 1.5 line spacing, bullets/numbering, shaded table with merged cells, image, header + footer with PAGE/NUMPAGES fields, Cyrillic/Chinese/Arabic/Greek/Hindi text, a landscape section and a two-column section.
- Reference = LibreOffice 5-page PDF. **LibreOffice is a stand-in for Word**; Word itself was not available, so "identical to Word" is not verified for any option.
- Each candidate was rendered, converted to PNG and compared page by page. Only **one** synthetic document was used; real customer documents were not available.

## Root cause of the current Word → PDF problems
`mammoth` converts DOCX to *semantic* HTML on purpose: it discards fonts, sizes, colours, alignment, indents, spacing, margins, orientation, headers/footers, columns and cell shading. `docx2pdf.js` then re-invents a layout from that HTML using the 3 built-in Helvetica faces (WinAnsi only). Information is lost before our layout code runs, so UI or layout tweaks cannot restore it. The engine must read the DOCX XML directly.

## Results (same document)
| Requirement | Current tool | docx-preview + print-to-PDF | LibreOffice reference |
|---|---|---|---|
| Fonts / sizes / colours | Helvetica 11pt, black | kept (system substitutes) | kept |
| Cover page / title style | lost (small bold text) | kept | kept |
| Alignment, indent, spacing | lost | kept | kept |
| Header / footer | **lost** | header kept on sections 1–2, lost on later sections | kept |
| Page numbers (fields) | lost | **blank** ("Page of") | kept |
| Table borders / shading / merge | grid only, merge broken | kept | kept |
| Images | kept, stretched to full width | kept, correct size | kept |
| Unicode (RU/ZH/AR/EL/HI) | **all "?"** | rendered | rendered |
| Landscape page | lost | **not landscape in PDF** (single @page size) | kept |
| Two columns | lost | kept | kept |
| Bullets | text bullet | bullet glyph missing | kept |
| Page count | 3 | 4 | 5 |

## Options
1. **Keep mammoth + pdf-lib (status quo).** Free, small, private. Cannot reach the requested fidelity. Not recommended as the answer.
2. **docx-preview (Apache-2.0, ~21 KB gzip, pure browser JS) + browser Print → Save as PDF.** Measured above: large improvement; fits CSP (`style-src 'unsafe-inline'` already allowed). Limits: output is the browser's print dialog, not a direct download (awkward on phones); fonts are whatever the user's device has (Word fonts such as Calibri exist on Windows/macOS, not Linux/Android), so pagination can differ per device; page-number fields, per-section orientation, header inheritance and bullets showed defects and would need patches/post-processing; not a pixel-faithful Word engine.
3. **Own renderer: read DOCX XML → pdf-lib + fontkit + bundled open fonts.** Full control, direct download, embedded Unicode fonts (Noto/Liberation/Carlito/Caladea, all free licences, a few MB). It means writing a layout engine (line breaking, tables, sections, fields, numbering, floats). Realistic coverage of common documents, never full Word fidelity; large effort. Needs `@pdf-lib/fontkit` (MIT) — an earlier package install was blocked by the permission classifier, so this needs your approval.
4. **LibreOffice compiled to WebAssembly** (e.g. `@matbee/libreoffice-converter`, MPL-2.0). The only free route to a real office layout engine in the browser. **Measured:** `soffice.wasm` 140.6 MB + `soffice.data` 95.1 MB (tarball 79.5 MB). Cloudflare Pages allows 25 MiB per file, so it would need chunking and reassembly; first use downloads tens of MB; memory-hungry on phones. **Not verified:** I could not run it here (the sandbox blocked executing the downloaded package), so I have not seen its output quality or whether chunked hosting works. Its pdf→docx direction is likely poor (PDF is imported as drawing objects).
5. **Server-side conversion** (LibreOffice in a container, a paid API). Best quality but needs paid hosting/APIs and uploads user files. Excluded by your constraints.

## PDF → Word
Test: the reference PDF through the live tool, re-rendered with LibreOffice. Text and all Unicode survive (Word is Unicode-native). Lost or wrong: header/footer text becomes repeated body text, the table is flattened to a run of text, wrapped lines merge into wrong paragraphs, one body fragment was promoted to a heading, colours/fonts/alignment/indents lost, list formatting mangled, landscape/columns not reproduced. A PDF stores positioned glyphs, not paragraphs or tables, so structure must be *guessed* (table detection from ruling lines/alignment, header/footer detection by repetition across pages, style detection from font info that pdf.js exposes). Those heuristics can be added in the existing stack and would improve it noticeably, but exact reconstruction is not achievable under a zero-cost browser architecture; no free engine does it reliably either.

## Recommendation (needs your decision)
- Word → PDF: option 3 (own XML-based renderer with embedded open fonts) is the only direct-download, zero-cost, Cloudflare-compatible path I'm confident can be built and *verified* here; expect good fidelity on common documents, stated honestly as "close, not identical". Option 2 is a faster, smaller step with the defects listed. Option 4 is worth a separate spike once you approve running it.
- PDF → Word: add table, header/footer, paragraph and style heuristics; keep the existing limitation notice about layout.
- Either way, the tool pages must not claim full formatting preservation.

---

# Update: implementation (branch `claude/word-pdf-engine`)

The recommendation above (replace the mammoth/HTML path with a direct OOXML renderer + embedded Unicode fonts, using `@pdf-lib/fontkit`) was implemented. The LibreOffice-WASM package was **not** run. Everything runs in the browser; the only network requests are same-origin font files fetched on demand.

## What was built
`src/engines/docx-render/`: `parse.js` (OOXML → model), `layout.js` (line breaking, tabs, bidi, tables), `flow.js` (pagination, columns, keep rules, widow/orphan, repeated table headers), `render.js` (PDF drawing), `fonts.js`/`fontprep.js` (font substitution, subsetting workaround), `bidi.js`, `index.js` (`convertDocx`). Fonts: `public/fonts/` (see its README). Old `docx2pdf.js` and the `mammoth` dependency were removed.

## How it was measured
Word is not available here, so **LibreOffice 's PDF export of the same .docx is used as a stand-in reference** (it is a different layout engine from Word, so parity with it is evidence, not proof, of parity with Word). Five test documents (generated by scripts, not real customer files): `complex` (cover page, columns, tables, images, headers/footers), `invoice` (8 pages, repeating table header), `report` (headings, TOC with dot leaders, lists, footnote-style notes), `multilingual` (Latin, Cyrillic, Greek, Arabic, Hebrew, Devanagari, Thai, Chinese), `roundtrip` (docx-library output). Metrics come from `pdftotext -bbox`: same page, same line breaks, x position within 3 pt. docx-preview (rendered in Chromium and printed to PDF) was measured the same way.

| doc | pages (ref / mine / docx-preview) | words matched (mine / dp) | same page (mine / dp) | x ≤ 3 pt (mine / dp) | same line breaks (mine / dp) |
|---|---|---|---|---|---|
| complex | 5 / 5 / 4 | 77% / 70% | 97% / 38% | 38% / 83% | 90% / 92% |
| invoice | 8 / 8 / 4 | 99% / 90% | 100% / 16% | 9% / 1% | 100% / 100% |
| report | 4 / 4 / 4 | 99% / 98% | 93% / 82% | 99% / 42% | 100% / 97% |
| multilingual | 1 / 1 / 1 | 72% / 84% | 100% / 100% | 42% / 27% | 93% / 98% |
| roundtrip | 1 / 1 / 2 | 94% / 77% | 100% / 73% | 99% / 4% | 100% / 96% |

Reading: the new engine reproduces page counts on all five and assigns text to the right page far more often than docx-preview; docx-preview is better on horizontal position for `complex` (multi-column word matching is noisy there) and on word matching for `multilingual` (the reference PDF's own shaping differs). These numbers are specific to these five files and do not show that arbitrary documents will match.

Automated checks added: 6 engine unit tests (`tests/unit/docx-render.test.js`: selectable text, embedded font programs, A4 size, colour operator, header/footer with PAGE/NUMPAGES on every page, table text, 120-paragraph pagination, Cyrillic/CJK drawn with no unsupported characters, invalid input rejected, bidi order, font-padding workaround), a browser e2e test that converts a Calibri/Cyrillic/CJK/Arabic document with header+footer and checks the output bytes, and the updated older e2e tests. One bug was found by the new tests (headers/footers vanished after page 1 when `evenAndOddHeaders w:val="false"` was present) and fixed.

## Remaining differences (not fixed — measured or known)
1. **Not Word's layout engine.** Automatic page breaks and line breaks can differ from Word, especially in long documents and around keep-with-next / widow rules; no kerning is applied (widths are glyph advances), so lines can break at slightly different words.
2. **Font substitution.** Calibri→Carlito, Cambria→Caladea, Arial→Liberation Sans, Times New Roman→Liberation Serif, Courier New→Liberation Mono, Georgia/Verdana→DejaVu; everything else falls back to Liberation Sans. Metrics match for the first five, glyph shapes do not. Users are told which fonts were substituted.
3. **Floating objects.** Only `wrapNone`/behind anchors are positioned absolutely; square/tight/through wrap are drawn inline, so surrounding text does not flow around them. Text boxes become ordinary paragraphs; shapes, WordArt, charts, SmartArt, equations (OMML), ink are skipped or simplified. EMF/WMF images are skipped (reported).
4. **Fields** other than PAGE/NUMPAGES (TOC, cross-references, dates, mail merge) show their cached text and are not updated; hyperlinks are clickable but internal bookmarks are not.
5. **Footnotes/endnotes** are appended as a "Notes" list instead of at the bottom of each page. Tracked changes show the final text; comments are dropped.
6. **Bidi** is a simplified implementation (no explicit embeddings/isolates, limited number handling); Arabic shaping and Indic/Thai shaping use fontkit and look right in the checked samples but are not exhaustively tested. Vertical text and East-Asian line-breaking (kinsoku) rules are not implemented.
7. **Tables:** complex nested tables with percentage widths, floating tables and unusual border-conflict rules are approximations. Row splitting works; `cantSplit` is honoured.
8. **Page layout:** the gutter width is subtracted from the text width but mirrored margins are not implemented; line numbering, page borders (reported as a note) and watermarks (VML/DrawingML text) are not rendered; column balancing is only done for continuous sections.
9. **Images:** source-rectangle crops are applied; rotation/flip, recolour, brightness/contrast and artistic effects are not. GIF/BMP/WebP go through the browser canvas (GIF: first frame only).
10. **Performance/size:** first conversion downloads the fonts it needs (the bundled font files total 12 MB; e.g. Carlito Regular and Bold are about 0.63 and 0.68 MB, so a Calibri document needs roughly 1.3 MB, plus any script-specific font); 100-page documents were not benchmarked.
11. **Reference caveat:** all comparison numbers use LibreOffice as the reference; no comparison against real Microsoft Word output was possible here.

## PDF → Word
`src/engines/pdf-processing/text.js` gained style-aware extraction (`itemsToRichLines`, `richBlocks`, `stripRunning`, `parseFontName`) and the tool now writes: font names (from the PDF's font objects via `fontExtraProperties`), sizes, bold/italic, centre/right alignment, left indents, simple bullets (including symbol-font bullets), spacing before paragraphs, page size and margins estimated from the body text, and repeated header/footer lines (with a PAGE field when the repeated line is a bare page number). Verified by converting four PDFs, re-opening the produced .docx in LibreOffice and re-exporting: page counts matched (4/4, 5/5, 8/8, 1/1); word recall against the source PDF text was 100% (report), 99% (complex), 96% (invoice), 92% (multilingual); fonts survived the round trip. Not done: table reconstruction, text colours, borders/shading, text boxes, forms, right-to-left paragraph direction, and anything involving scanned pages (OCR is a separate tool). A superscript fragment on its own text row is merged inline but may land in the wrong place within the line.
