# Remaining work, required configuration and limitations

State: PR #10 (`claude/blog-cms`) is open, **not merged**, production unchanged. All CMS code and documentation are on GitHub in that branch. Nothing paid is enabled.

## A. Owner configuration (no code; dashboards only)
| # | Task | Where | Guide |
|---|---|---|---|
| 1 | Review and merge PR #10 when satisfied | GitHub | |
| 2 | Create D1 `toolhub-cms`, bind as `DB` (Production) | Cloudflare dashboard | ADMIN-SETUP Steps 2, 4 |
| 3 | Generate sign-in credentials at `/auth-setup/`, add secrets `AUTH_SECRET` and `ADMIN_CREDENTIALS` (no card, no Access) | Pages settings | Steps 5, 6 |
| 4 | Redeploy, sign in, press **Set up database**, create author/category | `/admin/` | Step 7 |
| 5 | Optional: test first on the preview deployment with `toolhub-cms-preview` | | "Testing on the preview deployment" |
| 6 | Optional and **paid-method-gated**: R2 bucket `toolhub-media` bound as `MEDIA` | | Step 3 (needs your approval) |
| 7 | Submit `/sitemap.xml` and `/sitemap-blog.xml` in Search Console | | PUBLISHING-WORKFLOW |
| 8 | Decide brand, buy domain, attach it, set `SITE_DOMAIN` + `SITE_URL`, update Access, redirect/Search Console | | DOMAIN-MIGRATION |
| 8a | Brand, logo, favicon, SEO defaults: Admin → Website settings, then Publish (needs `SETTINGS_URL`, optional `DEPLOY_HOOK_URL`) | | WEBSITE-SETTINGS |
| 9 | Manual W3C validation of `/blog/`, an article page and `/admin/` (validator unreachable from the build environment) | | |
| 10 | Legal review of Privacy/Terms/Disclaimer by a qualified person (not done; drafts are not legal advice) | | TEST-REPORT |
| 11 | AdSense/analytics: only after domain + consent management decisions | | ADSENSE-CHECKLIST |

## B. Unverified (cannot be tested from the build environment)
- Behaviour on real D1, R2 and Cloudflare Access. Tests use real SQL (SQLite), an in-memory R2 stand-in, a fake Access issuer producing real RSA JWTs, and the real password/TOTP sign-in code with computed authenticator codes. Expect to fix small differences found during the first real run (the most likely spots: Access cookie/JWT header names behind the preview hostname, binding names, first-run schema creation).
- Production and preview pages could not be opened from this environment; only the Cloudflare build status was checked.
- Whether Muse AI (or any specific platform) can call `/api/v1` (`docs/MUSE-AI-INTEGRATION.md`).
- Free-tier numbers quoted in the docs are from memory of Cloudflare's published limits; verify on Cloudflare's pricing pages.

## C. Known limitations of the CMS (also in KNOWN-LIMITATIONS.md)
1. Basic rich-text editor (contenteditable); no revision history, autosave, comments or multi-user editing roles (every allowed admin has full rights).
2. JSON backup/restore is implemented (preview, validation, duplicate protection, overwrite confirmation, automatic safety backup). Limits: image files are not in the JSON; 200 articles / 10 MB per restore; API keys and unreferenced image rows are not restored; untested on real D1 and on the free plan's CPU/query ceilings. D1 Time Travel (30 days) remains the disaster-recovery route.
3. Public pages are cached 60 s, the blog sitemap 5 min; a change is not instant.
4. Images without R2: stored in D1, 1.5 MB max each. SVG is not accepted.
5. Images from other websites inside articles are removed (CSP would block them).
6. Tags are created from the article form; there is no separate tag-management screen. Author avatars are not implemented.
7. One scheduled-publish mechanism only (date check at request time); no email/social notifications.
8. Rate limiting is stored in D1 (one small write per API call).
9. `/api/v1` uses API keys only; the admin session cookie never works there. (If you ever enable the optional Cloudflare Access, keep `/api/v1` outside it.)
10. The 15 file-based article drafts are not imported; they stay unpublished (paste them through **Import** after review).
11. The static `/blog/` page remains as fallback when the database is not connected.

## D. Non-CMS items still open in the wider project
- **HEIC tools** (2) are Blocked: the in-browser decoder could not be used (no approved dependency/test). Not published.
- **Text to PDF** and **invoice generator** still use Western-only built-in PDF fonts (non-Latin text shows `?`); Word to PDF embeds fonts. See KNOWN-LIMITATIONS.
- **Consent management** is not implemented (ads and analytics are disabled, so none is needed now).
- **Brand name** is temporary ("ToolHubs24"); trademark/domain check pending.
- Legal pages say "not legal advice"; contact email is in place; Pakistan governing-law clause was kept at your request.
- The 15 blog drafts need human review before any publishing.

## E. Does anything important remain before the Claude Code subscription ends?
**Nothing blocking for the code as it stands.** The tool suite (108 published), tests (302 unit, 652 browser), legal pages and CMS are complete and on GitHub.
Things worth doing **while an assistant with code access is still available** (each is a code change):
1. **First real-Cloudflare shakedown.** Do the preview setup and report any error text; fixing mismatches needs code access. This is the most valuable use of remaining time.
2. ~~A JSON backup restore button~~ (done in this PR; needs the real-Cloudflare check like everything else, including a restore of your real content on the preview first).
3. **Muse AI field mapping** once you know its payload format.
4. **Domain/brand follow-ups** that still need a code change: redirecting the old `pages.dev` host, replacing apple-touch/PWA icons and the built-in sharing images (`scripts/make-brand-assets.mjs`), the owner/country wording in `src/content/legal.js`, verification meta tags. Everything else is dashboard-only (`WEBSITE-SETTINGS.md`).
5. Optional polish: tag management screen, author avatars, 301-redirect management UI, AdSense ID after approval.
Routine publishing, image uploads, SEO edits, scheduling, backups and API keys do **not** need code access.
