# Deployment (Cloudflare Pages Free)

> Nothing has been deployed. Deployment, pushing to GitHub and any public hosting need the owner's explicit approval.

## Build
```bash
npm ci
npm run build          # outputs ./dist (only tools with impl=Implemented and test=Passed are published)
```
- Build command: `npm run build` · Output directory: `dist` · Node 22 (set the environment variable `NODE_VERSION` to `22` if the build image defaults to an older version; `.nvmrc` pins 22).
- No environment variables are required. `INCLUDE_UNTESTED=1` and `INCLUDE_DRAFTS=1` are for local testing only; never set them in production.

## Cloudflare Pages
1. Create a GitHub repository (private first) and push (owner decision).
2. Cloudflare dashboard → Workers & Pages → Create → Pages → connect the repository.
3. Set the build command and output directory above.
4. After the first deploy, set the `SITE_DOMAIN` build variable in Cloudflare to the real origin (currently `https://toolhub-5a1.pages.dev`; no code edit needed, see WEBSITE-SETTINGS.md), rebuild so canonical URLs, sitemap and Open Graph are correct.

## Limits checked against Cloudflare Pages Free
| Limit | Value | This site |
|---|---|---|
| Max file size | 25 MiB | largest file is `ort-wasm-simd-threaded.wasm`, 14.8 MB |
| Max files | 20,000 | about 314 |
| Headers / redirects | `_headers`, `_redirects` supported | generated at build, CSP included |

(Limits are those documented by Cloudflare at the time of writing; re-check on their site before launch.)

## Security headers
`dist/_headers` is generated with a strict CSP: `default-src 'self'`, scripts only from this origin plus one hash for the theme snippet and `wasm-unsafe-eval` (needed by WebAssembly: OCR, background remover, HEIC), `worker-src 'self' blob:`, `frame-ancestors 'none'`. No third-party scripts are loaded. If ads are enabled later, the CSP must be extended deliberately (see ADSENSE-CHECKLIST.md).

## Caching
Content-hashed files are immutable for a year; fixed-name vendor files, workers and models are cached for a week.

## Local preview
```bash
npm run preview   # serves dist/ with the real CSP
```

## Rollback
Cloudflare Pages keeps previous deployments; promote an earlier one from the dashboard.

## Blog CMS (Cloudflare Functions, D1, Access)
The `functions/` folder is deployed automatically by Cloudflare Pages next to the static site. It stays inert until you follow `ADMIN-SETUP.md` (D1 binding `DB`, optional R2 binding `MEDIA`, Access application, variables `ACCESS_TEAM_DOMAIN`, `ACCESS_AUD`, `ADMIN_EMAILS`). No `wrangler.toml` is used so the dashboard bindings stay editable. Design: `docs/CMS-ARCHITECTURE.md`; external API: `docs/CMS-API.md`.
