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
