# Test report

Only results actually observed are listed. Last full run (bug-fix / UX / QA pass on branch claude/bugfix-qa-ux): 2026-12-09, Chromium (Playwright's bundled build) on Linux, headless, against `dist/` served by `scripts/serve.js` with the real CSP (so CSP violations appear as console errors and fail the test).

## Results
| Suite | Command | Result |
|---|---|---|
| Registry validation | `npm run validate` | pass: 110 registered, 108 published, 9 categories (2 HEIC tools Blocked) |
| Unit (Vitest) | `npm test` | 406 / 406 passed (22 files, incl. Unicode PDF tests with real generated PDFs, incl. 12 output-file-name tests, incl. 22 admin sign-in tests: RFC 6238 vectors, password hashing, TOTP/recovery replay, rate limits, cookie flags, forged/expired sessions, CSRF, logout, API keys vs cookies; Website settings validation, admin API, runtime domain and a full-site rebrand/domain build test (all 124 pages and 108 tools), incl. 97 CMS tests (21 for JSON backup/restore: validation, preview, duplicate/slug handling, overwrite confirmation, automatic safety backup, admin-only access): sanitizer/XSS, Access JWT auth, CSRF, SQL injection strings, publishing, sitemap, API keys/scopes/rate limits, media validation; incl. page-number ranges, incl. DOCX renderer and PDF→Word style extraction, incl. scientific calculator, JSON counts, calculator known answers, barcode validation, typing score, PDF columns) |
| E2E smoke (every tool page loads, no console/CSP errors, content present) | `tests/e2e/smoke.js` | 252 / 252 |
| E2E functional (calculators, text, SEO, business, utility, developer) | `tests/e2e/functional.js` | 64 / 64 |
| E2E QA regression (crop preview, blur region picker, invoice, ad revenue, EAN/UPC decode, typing custom text, multilingual invoice) | `tests/e2e/qa.js` | 7 / 7 |
| E2E cross-tool controls audit (labels, sliders, previews, download == preview, cropper output) | `tests/e2e/controls.js` | 108 / 108 |
| E2E images | `tests/e2e/images.js` | 38 / 38 |
| E2E PDFs (incl. Text to PDF with Urdu/Arabic/Chinese and Korean warning; Word→PDF engine: fonts embedded, header/footer page numbers, Cyrillic/CJK; PDF→Word styles, header/footer) | `tests/e2e/pdfs.js` | 28 / 28 |
| E2E design | `tests/e2e/design.js` | 7 / 7 |
| E2E ML tools (OCR, background remover) | `tests/e2e/ml.js` | 3 / 3 |
| E2E layout: mobile menu at 320/375/390/414/768 px in light and dark, desktop nav, contact email links | `tests/e2e/layout.js` | 15 / 15 |
| E2E search combobox (aria-expanded, keyboard, static markup guard on all pages, phone width) | `tests/e2e/search.js` | 4 / 4 |
| E2E accessibility (axe-core, WCAG A/AA + best-practice; 27 pages x light/dark x 1280/390 px) | `tests/e2e/a11y.js` | 108 / 108 |
| E2E essential pages (metadata, canonical, indexable, links, contact copy button and mailto templates, privacy/disclaimer wording, owner identity) | `tests/e2e/essential.js` | 10 / 10 |
| E2E blog CMS (nav on desktop/phone/footer, empty state, admin 401, write/publish/unpublish flow with sitemap and JSON-LD, media upload, Markdown import, admin axe + phone overflow, API key lifecycle). Real Functions run in-process on node:sqlite D1 and a fake Access issuer; NOT real Cloudflare | `tests/e2e/cms.js` | 9 / 9 |
| SEO audit | `npm run seo-audit` | 0 errors, 0 warnings (no thin pages, no near-duplicates above 50%, og:image files exist); see SEO-AUDIT.md |
| Performance (local Chromium) | `npm run perf-check` | CLS 0-0.003; no heavy libraries loaded on page load; see SEO-AUDIT.md |
| Unicode PDFs (manual) | generated PDFs for Text to PDF and the invoice generator rendered with `pdftoppm` and inspected | accented Latin, Greek, Cyrillic, Hebrew, Thai, Chinese, kana, Hindi conjuncts, Arabic/Urdu/Persian shaping, RTL right alignment and number ordering look correct; Korean and Bengali show "?" with a warning; Arabic vowel marks can sit slightly off (documented in KNOWN-LIMITATIONS.md) |
| Blog featured WebP (manual, temporary published article, since removed) | build + inspect HTML and overflow at 320/390/768/1280 px | 1200 x 630 and 900 x 500 WebP: correct width/height, `og:image`, sitemap entry, no overflow; unit tests cover invalid WebP rejection |
| HEIC tools (disabled) | `HEIC=1 node tests/e2e/ml.js` | 4 / 4 passed before the tools were disabled; not part of the current run |
| Static lint of built HTML | `npm run lint` | 126 pages, 0 errors, 0 warnings |
| Internal link check | `npm run check-links` | 6,203 references, 0 broken |

Total E2E in the current configuration: 739 / 739 (252 + 64 + 38 + 28 + 7 + 3 + 7 + 108 + 15 + 4 + 10 + 13 + 6 + 108 + 76; the filename suite has 76 checks and the Unicode PDF checks are included; the CMS suite has 13 tests incl. Website settings, the sign-in suite `auth.js` has 6: credential generator with zero network requests, redirect to login, generic errors, sign-in/logout, recovery code once, lockout). `npm audit`: 0 vulnerabilities. Per-tool results: see QA-REPORT.md. The smoke total counts several checks per page.

## What "real output" means here
Tool tests do not just check that a page renders. They feed real files and verify the downloaded bytes: images are decoded again and pixels sampled; compressed files are checked against byte targets; PDFs are re-opened with pdf.js and page counts, text and drawing operators checked; ZIPs are unzipped; a real HEIC file (created with pillow-heif) is decoded and its two colours checked; OCR is checked against text drawn into an image; the background remover is checked for an opaque subject and transparent corners. Bugs found by these tests during development were fixed (see git history).

## Not tested (see KNOWN-LIMITATIONS.md)
Firefox, Safari/WebKit, real mobile devices and touch input, screen readers, Lighthouse scores and real-network performance (only local page-weight/CLS measurements were made), very large files, a live deployment, Pinterest/Open Graph validators.

## Re-running
```bash
npm run validate && npm test && npm run build && npm run lint && npm run check-links
INCLUDE_UNTESTED=1 npm run build   # only needed while a tool is still marked Testing
npm run test:e2e
```

## W3C HTML validation of the five essential pages (manual, reported by the owner)
The owner validated the pages with the W3C Nu HTML Checker on Cloudflare preview deployment `67c8219d` (commit db11b29) and reported 0 errors and 0 warnings for each:

| Page | Errors | Warnings |
|---|---|---|
| About Us (`/about/`) | 0 | 0 |
| Contact Us (`/contact/`) | 0 | 0 |
| Privacy Policy (`/privacy-policy/`) | 0 | 0 |
| Terms of Use (`/terms-of-use/`) | 0 | 0 |
| Disclaimer (`/disclaimer/`) | 0 | 0 |

These results were not produced in the automated environment (the validator is unreachable from it) and are recorded as reported by the owner.

The owner then repeated the manual W3C Nu HTML Checker validation on the latest Cloudflare preview deployment (`https://765c3b4f.toolhub-5a1.pages.dev`, commit `49f5519`, which includes the later commits `3dc24bf` and `3f4ebe4`) and reported that all five essential pages passed with 0 errors and 0 warnings.

## Preview indexing (manual, reported by the owner)
The owner manually verified that the Cloudflare preview homepage returns the response header `X-Robots-Tag: noindex`. This header comes from Cloudflare's handling of preview deployments; the site's own `_headers` file does not set `X-Robots-Tag`, and the built production pages carry `<meta name="robots" content="index,follow,max-image-preview:large">`, are allowed by `robots.txt` and are listed in `sitemap.xml`.

## Legal pages: outstanding review (not legal advice)
The Privacy Policy, Terms of Use and Disclaimer were written by the project, checked against the site's actual behaviour, and have **not been reviewed by a lawyer**. Removing the "Draft for owner review" banner does not change that. Items still needing professional review:
- the Pakistan governing-law clause and how it interacts with mandatory consumer rights elsewhere;
- the limitation-of-liability wording and its carve-outs (fraud, death or personal injury, non-waivable consumer rights);
- the data-protection wording (retention of emailed correspondence, the rights section, children's privacy age) for the jurisdictions the site serves;
- the owner being an individual (Fraz Haidar) rather than a registered company;
- before any advertising is enabled (AdSense is disabled): consent handling, the advertising section and `ads.txt`.

## Word → PDF / PDF → Word engine work (branch claude/word-pdf-engine)
Fidelity measurements against a LibreOffice reference (not Word), the docx-preview comparison and the full list of remaining differences are in `docs/WORD-PDF-ENGINE-INVESTIGATION.md`. Formatting is **not** claimed to be fully preserved; only the items covered by the automated tests above and the measured corpus results there are demonstrated. Also run: `npm run validate`, `npm run build` (124 pages, 108/110 tools published), `npm run lint` (0 errors, 0 warnings), `npm run check-links` (6,203 references, 0 broken), `npm run seo-audit` (0 errors, 0 warnings), `npm run perf-check`.


## Output file names and brand rename (AllToolsHub, now ToolHubs24) (branch `claude/output-names-rebrand`)
Run on the final commit: validate OK; unit 238/238; build 124 pages, 108/110 tools published; lint 126 pages 0 errors 0 warnings; link check 0 broken; SEO audit 0 warnings 0 errors; perf-check completed; E2E 719/719 (axe accessibility suite included). Trial merge of this branch with PR #10 and PR #11 (throwaway worktree, nothing pushed): code merges cleanly; only the two documentation files that already conflict between #10 and #11 need hand-merging; combined run: 406 unit, CMS 13/13, sign-in 6/6, filenames 76/76, build/lint/links/SEO clean. Manual checks still open: real-browser downloads of Urdu/Arabic names on Safari/Firefox/mobile (Chromium on Linux verified); Chromium replaces the zero-width non-joiner in a saved name with an underscore.

## Rebrand to ToolHubs24 (branch `claude/rebrand-toolhubs24`)
Run on the final tree: validate OK (110 tools, 108 published); unit 410/410 (23 files, incl. new `legacy-brand.test.js`); build 124 pages; lint 129 pages 0 errors 0 warnings; link check 6874 refs 0 broken; SEO audit 0 warnings 0 errors; perf-check ran; e2e 739/739 (252+64+38+28+7+3+7+108+15+4+10+13+6+108+76, incl. CMS, auth, filenames, axe). No "AllToolsHub" remains in `dist/`. Not tested here: live Cloudflare deployment and publishing from the dashboard (needs `DEPLOY_HOOK_URL` and `SETTINGS_URL`, see WEBSITE-SETTINGS.md).

## New logo, Website settings save/upload hardening, related-tool cards, image fitting, domain (branch `claude/logo-settings-fixes`)
Run on the final tree: validate OK (110 tools, 108 published); unit 416/416 (24 files; new `logo-settings.test.js`, extended `rebrand-build.test.js` for domain/canonical/sitemap/robots/structured-data/favicon consistency); build 124 pages; lint 129 pages 0 errors 0 warnings; link check 7003 refs 0 broken; SEO audit 0 warnings 0 errors; perf-check ran; e2e 744/744 (252+64+38+28+7+3+7+108+15+4+10+18+6+108+76; CMS suite 18, including new tests for the logo on desktop/phone, Website settings image uploads, network/redirect/server error messages, wide-image fitting, related-tool cards and draft preview). `tests/e2e/lib.js` now ignores browser-cancelled image requests (a logo still loading when a test navigates away).
Default social image: `og-default.png` (559 KB) replaced by `og-default.jpg` (60 KB, same design, 1200x630), references updated and tested.
Not reproducible here: the production "Failed to fetch" (this sandbox cannot reach the live site); the in-process handlers save and upload correctly with the real CSP, same-origin cookies and CSRF. The client now reports the real class of problem (see ADMIN-SETUP.md Troubleshooting). Not tested here: live Cloudflare deployment and the deploy hook.
