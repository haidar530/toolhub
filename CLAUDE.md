# CLAUDE.md – working notes for this repository

## Rules that must not be broken
- No fake functionality: a tool either really processes the input in the browser or is marked Blocked in `src/config/tool-status.js`.
- A tool is published only when `impl: 'Implemented'` **and** `test: 'Passed'`. Flip to Passed only after real e2e tests pass.
- Do not invent author names, dates, statistics, reviews, publisher IDs or contact details. Legal pages and blog articles are drafts.
- No external scripts, CDNs or paid APIs. CSP is `default-src 'self'`; no inline event handlers (use `addEventListener`).
- Do not deploy, push or create a public repository without the owner's approval. Local commits are fine.
- Update PROGRESS.md (`node scripts/gen-progress.js`) and TEST-REPORT.md with real results after changes.

## Adding a tool
1. Add a row in `src/config/tools.registry.js` (number, name, slug, category, icon, description, keywords, related).
2. Add `src/client/tools/<slug>.js` exporting `default(root)`. Reuse `_img.js` (`imageTool`), `_pdfTool.js`, `_convert.js` etc. Put pure logic in `src/engines/` with Vitest tests.
3. Add content with `c({...})` in `src/content/tool-content/<category>.js`.
4. Add `'slug': { impl: 'Implemented', test: 'Testing', ... }` to `tool-status.js`, build with `INCLUDE_UNTESTED=1`, write e2e tests that verify output bytes, then set `test: 'Passed'`.
5. `npm run validate && npm test && npm run build && npm run lint && npm run check-links && npm run test:e2e`.

## Playwright test tips
- `getByLabel` matches aria-label first; use `{exact:true}` to avoid substring clashes.
- Use `page.locator('#tool-root input[type=file]')` for uploads; the `harness.js` `ONLY=<regex>` env var filters tests by slug.
- Pointer drags need the target inside the viewport (use a tall viewport).
- If port 4400 is busy: `pkill -f tests/e2e/`.
- `NO_MIN=1 npm run build` disables minification for readable stack traces.

## Layout
`src/config` registry/status/site/ads · `src/client` browser code · `src/engines` pure logic · `src/templates` HTML templates · `src/content` page text and articles · `scripts` build, lint, link-check, brand-asset and progress generators · `tests` unit + e2e · `public` static files incl. `models/u2netp.onnx` and `_headers`.
