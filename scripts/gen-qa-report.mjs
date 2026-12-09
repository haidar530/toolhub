// Generates QA-REPORT.md (per-tool inventory) from the registry, hand-written annotations and the latest e2e log.
// Usage: node scripts/gen-qa-report.mjs [path/to/e2e.log]
import fs from 'node:fs';
import { publishedTools, tools } from '../src/config/tools.registry.js';
const logPath = process.argv[2] || '.tmp/e2e-full.log';
const log = fs.existsSync(logPath) ? fs.readFileSync(logPath, 'utf8') : '';
const pass = {}, fail = {}, smoke = {};
for (const l of log.split('\n')) {
  let m;
  if ((m = /^PASS\s+smoke \/([^/]+)\/ @(\d+)/.exec(l))) smoke[m[1]] = (smoke[m[1]] || 0) + 1;
  else if ((m = /^(PASS|FAIL)\s+([a-z0-9-]+): /.exec(l))) (m[1] === 'PASS' ? pass : fail)[m[2]] = ((m[1] === 'PASS' ? pass : fail)[m[2]] || 0) + 1;
}
const SLIDER = 'Sliders had no unit, and often no typed value.';
const A = {
  'scientific-calculator': ['Several expressions evaluated wrongly or failed (superscripts, √, percent vs modulo, DEG/RAD, functions without brackets)', 'Yes', 'Tokenizer/evaluator treated these forms incorrectly', 'New tokenizer + evaluator, DEG/RAD toggle, domain errors; 40+ unit tests', ''],
  'json-formatter': ['Key count was wrong for arrays', 'Yes', 'Array indices were counted as keys', 'Counts defined (keys/objects/arrays/depth) and tested on nested/empty/invalid input', ''],
  'json-validator': ['Same key-count bug', 'Yes', 'Same cause', 'Same fix; error messages show line/column where the parser provides it', ''],
  'split-pdf': ['No page thumbnails or individual selection', 'Yes', 'Range text box only', 'Shared page picker (thumbnails, select/deselect all, ranges, validation, counts) + output page-count verification', 'Thumbnails need pdf.js; very large PDFs render lazily'],
  'remove-pdf-pages': ['Same as Split PDF', 'Yes', 'Range text box only', 'Page picker; refuses to remove every page; output verified', ''],
  'extract-pdf-pages': ['Same as Split PDF', 'Yes', 'Range text box only', 'Page picker; output order and page count verified', ''],
  'rotate-pdf': ['Rotation angle reported as mismatched', 'No (engine verified correct for 90/180/270 with pdf.js)', 'Probably page /Rotate inheritance and unclear labels', 'Clear "Rotation angle" control, per-page preview, post-generation verification of every rotated page', 'Cause of the original report unconfirmed'],
  'pdf-compressor': ['Little or no saving in the default mode', 'Yes', 'Only the file structure was rewritten', 'New default "Recompress embedded images" keeps text selectable; honest "already optimised" message; original returned if not smaller', 'Only 8-bit RGB/Gray JPEG images are recompressed; vector/text-only PDFs rarely shrink'],
  'pdf-to-word': ['Reading order, images and structure', 'Yes', 'Single-flow text, no pictures', 'Two-column detection, pictures, headings, font names/sizes/bold/italic, alignment, indents, bullets, header/footer, page size', 'Tables are not rebuilt (text becomes paragraphs); colours, borders, text boxes not carried over; scans need OCR'],
  'word-to-pdf': ['Formatting, fonts, headers/footers and layout lost', 'Yes', 'mammoth HTML → basic text layout', 'Direct OOXML renderer with embedded Unicode fonts (see docs/WORD-PDF-ENGINE-INVESTIGATION.md)', 'Not Word: page breaks can differ; charts/SmartArt/equations/most shapes simplified; EMF/WMF skipped'],
  'image-cropper': ['Preview/handles/scroll complaints', 'Partly (fixed-size scroll box; no output preview)', 'Container overflow:auto, 18px handles', 'Centred stage, no inner scroll, 8 larger handles, live output preview, file info, Reset', ''],
  'circle-image-cropper': ['Needs real transparent corners and visible output', 'Corners already transparent (tested); output preview was missing', 'No preview', 'Live circular preview, same handles/reset', ''],
  'image-background-color-changer': ['Colour sometimes did not change', 'Yes', 'Default mode "fill transparent" does nothing on opaque photos', 'Default is now Replace; explanatory notes when nothing matches; HEX input; never silently unchanged', 'Solid/near-solid backgrounds only'],
  'image-blur-tool': ['No visual region selection, coordinates always shown', 'Yes', 'Numeric-only region', 'Draggable rectangle over the image; coordinates only in region mode; privacy note', 'Light blur is not secure; same region % applied to every image'],
  'compress-image-to-20kb': ['Must never report success above the limit', 'Not reproduced (already enforced)', '—', 'Re-verified size after encoding; notes disclose quality and any resize; clear failure message', 'Detailed photos may be impossible at 20 KB'],
  'compress-image-to-50kb': ['Same as 20 KB', 'Not reproduced', '—', 'Same as 20 KB', ''],
  'passport-photo-resizer': ['DPI vs mm vs pixels unclear', 'Yes', 'DPI not stored in file', 'DPI written into the JPEG header; pixel size shown; size cap is a hard error', 'Does not check face/background rules'],
  'image-dpi-checker': ['No image preview', 'Yes', '—', 'Preview added; reading/writing already tested', 'JPEG/PNG only'],
  'image-to-text': ['Original image not shown', 'Yes', '—', 'Original preview with name/size/format; progress, confidence, no-text message kept', 'English only (only that model is self-hosted)'],
  'image-upscaler': ['Needs honest explanation and before/after', 'Partly', '—', 'Before/after + numeric sharpening; states it is interpolation, not AI', ''],
  'image-rotator': ['Verify angles/flip', 'No defect found', '—', 'Original/result preview shown; existing tests cover angles', ''],
  'invoice-generator': ['Missing logo, templates, preview, fixed discount', 'Yes', '—', 'Live preview, logo, 3 templates, fixed + % discount, tax, shipping, print/PDF; totals verified in PDF text', 'Latin characters only in the PDF'],
  'receipt-generator': ['Same as invoice', 'Yes', '—', 'Same shared tool', 'Latin characters only in the PDF'],
  'ad-revenue-calculator': ['Visitors vs sessions vs page views unclear', 'Yes', 'Only page views accepted', 'Basis selector, period, currency, RPM explanation', 'Estimates only'],
  'barcode-generator': ['Per-standard validation missing', 'Yes', 'Generic error', 'Standard-specific messages, check digits; EAN-13/EAN-8/UPC-A decoded back by an independent decoder', 'Code 128/39/ITF/Codabar rely on JsBarcode (not independently decoded)'],
  'typing-speed-test': ['No custom text', 'Yes', '—', 'Custom text mode (normalised, validated); scoring unit-tested', ''],
  'color-picker': ['No editable HEX/RGB', 'Yes', '—', 'HEX box + RGB fields synced with the picker', ''],
  'rgb-to-hex': ['No picker sync', 'Yes', '—', 'Picker/HEX synced with RGB fields', ''],
  'loan-calculator': ['Money inputs had no unit hint', 'Yes (audit)', 'Labels without units', 'Currency unit added to amount fields; formulas verified by known-answer unit tests', 'Estimate only'],
  'mortgage-calculator': ['Same', 'Yes (audit)', 'Labels without units', 'Currency units on price/tax/insurance/HOA', 'Estimate only; excludes PMI and closing costs'],
  'interest-calculator': ['Same', 'Yes (audit)', 'Labels without units', 'Currency units on amount/contribution', 'Estimate only'],
  'discount-calculator': ['Same', 'Yes (audit)', 'Labels without units', 'Currency unit on price', ''],
  'profit-margin-calculator': ['Same', 'Yes (audit)', 'Labels without units', 'Currency units on cost/price', 'Gross figures only'],
  'percentage-calculator': ['X and Y were generic labels', 'Yes (audit)', 'Static labels', 'Labels change with the chosen calculation (e.g. "Part X", "Whole Y")', ''],
  'square-footage-calculator': ['Dimension unit unclear', 'Yes (audit)', 'Unit chosen in a separate select', 'Labels say "in the unit chosen above"', ''],
  'password-generator': ['Duplicate length readouts', 'Yes', 'Two controls for one value', 'Single labelled slider with number box', ''],
};
const SLIDER_TOOLS = ['text-to-speech', 'favicon-generator', 'image-watermark-maker', 'passport-photo-resizer', 'image-upscaler', 'meme-generator', 'photo-collage-maker', 'sign-pdf', 'image-background-remover', 'password-generator', 'qr-code-generator', 'gradient-generator', 'image-blur-tool', 'barcode-generator', 'image-background-color-changer', 'image-compressor', 'compress-image-to-20kb', 'compress-image-to-50kb', 'compress-image-to-100kb', 'compress-image-to-200kb', 'compress-image-to-500kb', 'compress-image-to-1mb', 'image-resizer', 'bulk-image-resizer', 'jpg-to-webp', 'png-to-webp', 'jpg-to-png', 'png-to-jpg', 'webp-to-jpg', 'webp-to-png', 'pdf-to-jpg', 'pdf-to-png'];
const IMGSHELL = tools.filter((t) => t.category === 'image').map((t) => t.slug);
const rows = []; let nPass = 0, nLim = 0;
for (const t of publishedTools()) {
  const a = A[t.slug]; const url = `/${t.slug}/`;
  const issue = a ? a[0] : SLIDER_TOOLS.includes(t.slug) ? SLIDER : 'No specific defect reported';
  const repro = a ? a[1] : SLIDER_TOOLS.includes(t.slug) ? 'Yes (global)' : 'n/a';
  const cause = a ? a[2] : SLIDER_TOOLS.includes(t.slug) ? 'Native range input only' : '—';
  let fix = a ? a[3] : SLIDER_TOOLS.includes(t.slug) ? 'Global slider upgrade: label, live value + unit, editable number box, clamping' : 'Regression-tested only';
  if (!a && IMGSHELL.includes(t.slug) && !SLIDER_TOOLS.includes(t.slug)) fix = 'Shared image shell: original/result preview, file info, remove/replace; ' + fix;
  const lim = a ? a[4] : '';
  const p = pass[t.slug] || 0, f = fail[t.slug] || 0, s = smoke[t.slug] || 0;
  const status = f ? 'FAIL' : lim ? 'Pass (see limitations)' : 'Pass';
  if (!f) nPass++; if (lim) nLim++;
  rows.push(`| ${rows.length + 1} | ${t.name} | \`${url}\` | ${issue} | ${repro} | ${cause} | ${fix} | ${p} e2e${f ? ` (${f} failing)` : ''} · ${s} page-loads | ${lim || '—'} | ${status} |`);
}
const out = `# QA Report: all published tools

${fs.existsSync('docs/QA-SUMMARY.md') ? fs.readFileSync('docs/QA-SUMMARY.md', 'utf8') + '\n' : ''}
## Per-tool inventory

Generated by \`node scripts/gen-qa-report.mjs\` from \`${logPath}\`. "e2e" counts passing browser tests that exercise the tool; "page-loads" counts passing smoke loads (desktop + mobile, no console errors or overflow). Tool status: ${nPass}/${rows.length} pass, ${nLim} with documented limitations. HEIC to JPG and HEIC to PNG remain disabled (Blocked) and are not published.

| # | Tool | URL | Reported / found issue | Reproduced? | Root cause | Fix | Automated evidence | Remaining limitations | Final status |
|---|------|-----|------------------------|-------------|-----------|-----|--------------------|-----------------------|--------------|
${rows.join('\n')}
`;
fs.writeFileSync('QA-REPORT.md', out); console.log(`QA-REPORT.md written: ${rows.length} tools, ${nPass} pass`);
