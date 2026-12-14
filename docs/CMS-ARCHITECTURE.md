# Blog CMS architecture

## Decision
Cloudflare-native, free-tier friendly, no external services:

| Need | Choice | Why |
|---|---|---|
| Public blog pages | **Pages Functions** (`functions/blog/[[path]].js`) rendering from D1 | Server-rendered HTML with full SEO tags in the first response; no site rebuild to publish. Static tool pages are untouched. |
| Content storage | **D1** (SQLite) | Free allowance is large; real SQL (search, pagination, joins); built-in backups (Time Travel). |
| Images | **R2**, falling back to D1 (≤ 1.5 MB) when no R2 bucket is bound | R2 needs a payment method; the fallback keeps the CMS usable without one. |
| Login | **Built-in password + authenticator (TOTP)** with server-side sessions in D1, credentials in two Cloudflare secrets (`AUTH_SECRET`, `ADMIN_CREDENTIALS`); see `AUTH-SECURITY.md`. Cloudflare Access remains an optional alternative mode | Free, no payment method, no public registration, nothing domain-specific. |
| External integrations | `/api/v1/*` with scoped, revocable, hashed Bearer keys and per-key rate limiting | Platform independent. |
| Sitemap | `/sitemap-blog.xml` generated from D1 on request (5 min edge cache) | Updates on publish/update/unpublish with no rebuild. The static `sitemap.xml` (tools and pages) is unchanged. |

Rejected: a separate Worker (Pages Functions are enough and deploy with the site); Durable Objects/KV (not needed); a headless-CMS SaaS or any paid service; client-side rendering of articles (not crawlable on first response).

## Request flow
```
browser/crawler ──► Cloudflare Pages
   static files (tools, legal pages, /blog/ fallback)  ← served directly, no function
   /blog/*  ─► functions/blog/[[path]].js ─► src/cms/blog.js ─► D1 ─► HTML = page shell (dist/_cms/site.json) + article
   /admin/* ─► functions/admin/_middleware.js ─► verify session cookie (D1) ─► static dashboard (else 303 → /admin-login/)
   /api/admin/* ─► src/cms/adminApi.js (JWT + CSRF check on every request)
   /api/v1/*    ─► src/cms/publicApi.js (Bearer key + scope + rate limit)
   /media/*     ─► R2 (or D1) with nosniff and a sandboxing CSP
   /sitemap-blog.xml ─► D1
```
The **page shell** is the real site header, footer, CSS and scripts. `scripts/build.js` renders it once into `dist/_cms/site.json` with `@@TOKEN@@` placeholders, together with the tool list (for internal links) and the security headers. Functions fill the tokens (everything escaped; the article body is inserted last). Redeploying the site refreshes the shell, so navigation or design changes reach blog pages automatically.

## Data model (`src/cms/schema.js`)
`articles` (slug, title, excerpt, content_html, content_md, status draft|published, published_at, SEO fields, robots_index, related_tools, word_count), `authors`, `categories`, `tags` + `article_tags`, `media` (+ `media_data` for the D1 fallback), `slug_history` (301 redirects), `api_keys` (SHA-256 hash only), `rate_limits`, `audit_log`, `backups` + `backup_parts` (automatic and manual safety backups, stored in 400 KB chunks, newest 10 kept).
* **Scheduling:** `status = 'published'` with a future `published_at`. Every public query adds `published_at <= now`, so no cron job is needed.
* **Draft safety:** every public query filters on status and date; drafts have no public route.

## Security model
| Threat | Control |
|---|---|
| Unauthorised admin access | Server-side session check (HMAC-signed cookie, hashed id in D1, idle + absolute expiry) plus CSRF token on every admin page and API call; password + TOTP + rate limits + replay protection at sign-in; fail-closed when unconfigured. |
| CSRF | Writes require same-origin `Origin`/`Sec-Fetch-Site` and the custom header `X-Requested-With: toolhub-admin`; JSON content type; no CORS. |
| XSS | Allow-list HTML sanitizer on save (`src/cms/sanitize.js`: no scripts/styles/iframes/forms/handlers/`style`; URL scheme allow-list; images only from this site); everything else is escaped on output; JSON-LD escapes `<`; strict CSP (`default-src 'self'`, no inline script except the theme hash) is added to function responses. |
| SQL injection | Only bound parameters; dynamic SQL uses fixed column names; LIKE wildcards escaped. |
| Malicious uploads | Type detected from the file signature (never from the name/browser type); only JPEG/PNG/WebP/GIF/AVIF; no SVG; 5 MB limit (1.5 MB in D1 fallback); random keys; served with `nosniff` and `Content-Security-Policy: default-src 'none'; sandbox`. |
| API abuse | Keys are random, stored hashed, scoped, revocable; per-key and anonymous rate limits; editing a live article needs `articles:publish`; the API cannot delete. |
| Indexing of private pages | `noindex` meta + `X-Robots-Tag` on admin pages/API; drafts are never rendered publicly; `robots.txt` disallows `/admin/` and `/api/`. |
| Secrets | Only in Cloudflare variables/secrets; never in the repository; API tokens are shown once. |

## Limitations
See `KNOWN-LIMITATIONS.md` (CMS section).

## Backup and restore (`src/cms/backup.js`)
`GET /api/admin/export` builds the JSON. `POST /api/admin/restore/preview` validates and compares without writing. `POST /api/admin/restore` repeats validation and planning on the server (the browser's preview is never trusted), requires `confirm_overwrite: true` when `conflict: "overwrite"` would change existing records, stores a safety backup, then applies everything in **one D1 batch** (atomic). Records are matched by slug; backup IDs are never reused (references are resolved by slug/key through subqueries). All article HTML is re-sanitised; media rows are re-created only when the file exists in storage. Routes sit behind the same Access JWT + email allow-list + CSRF checks as every admin route; `/api/v1` has no such routes.

## Website settings and domain (added later)
* `src/config/site-settings.js` (pure, shared by build, Functions and tests) validates and applies brand, logo, favicon, contact email, social links and default SEO values. `src/config/site.config.js` holds the built-in defaults and applies `SITE_DOMAIN`, `SITE_NAME`…, then the dashboard settings passed in `SITE_SETTINGS_JSON`.
* `scripts/build.js` loads the settings from `SETTINGS_URL` (the public `/api/site-settings` function) or `SETTINGS_FILE`, validates them, then runs `scripts/build-site.js`. A failed or invalid download stops the build (the previous deployment stays live) unless `SETTINGS_OPTIONAL=1`.
* D1 table `settings` (key `site`, JSON value). Admin API: `GET/PUT /api/admin/settings`, `POST /api/admin/settings/publish` (calls the Cloudflare Pages deploy hook in `DEPLOY_HOOK_URL`, only if it matches Cloudflare's hook address). `dist/_cms/site.json` records `settingsHash` and `builtAt` so the dashboard can show whether the live build matches the saved settings.
* Runtime domain: `originOf()` = `SITE_URL`, else `SITE_DOMAIN`, else the domain the site was built with (invalid values are ignored). See WEBSITE-SETTINGS.md and DOMAIN-MIGRATION.md.
