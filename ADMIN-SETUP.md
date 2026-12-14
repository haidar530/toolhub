# Blog CMS and admin dashboard: setup guide

Everything below is done in the **Cloudflare dashboard** and the **GitHub website**. No command window is needed. Menu names in Cloudflare change from time to time; if a label differs slightly, look for the closest match.

> Nothing is switched on until you merge the pull request and complete these steps. Nothing here needs a paid plan, but see "Free-tier limits" for the one place Cloudflare asks for a payment method (R2).

## How it works (short version)
* The site stays static and fast. Only `/blog/*`, `/admin/*`, `/api/*`, `/media/*` and `/sitemap-blog.xml` run Cloudflare **Pages Functions**.
* Articles live in a **D1** database. Public article pages are rendered on the server from D1, so every page already contains its full text and SEO tags when it arrives (no JavaScript needed to read it).
* Images go to an **R2** bucket (or, without R2, into D1 up to 1.5 MB each).
* **Cloudflare Access** (free) is the login for `/admin/`. The server also checks the Access token itself and a list of allowed admin emails, so there is no public registration and no password to leak.
* Publishing, editing or unpublishing is instant. It needs **no rebuild, no GitHub commit and no Claude Code**. The blog sitemap (`/sitemap-blog.xml`) is generated live.
* Full design notes: `docs/CMS-ARCHITECTURE.md`. External API for SEO/writing tools: `docs/CMS-API.md`.

## Step 1: Deploy the code
1. On GitHub, review the pull request and merge it when you are happy (owner decision).
2. Cloudflare Pages deploys it automatically and detects the `functions` folder. Keep the build settings as they are (build command `npm run build`, output `dist`).
3. Pages project → **Settings → Variables and Secrets** → add `NODE_VERSION` = `22` if it is not set already.

## Step 2: Create the database (D1)
1. Cloudflare dashboard → **Storage & Databases → D1 SQL database → Create**. Name: `toolhub-cms`.
2. Nothing else to do here. The tables are created later from the admin dashboard.

## Step 3: Create image storage (R2, optional: needs your approval first)
**This is the only step that can involve a payment method. Skip it if you do not want to add one.** Nothing in this project switches R2 on by itself, and without it the CMS stores images inside D1 (JPEG, PNG, WebP, GIF or AVIF, 1.5 MB maximum each). For a normal blog with compressed featured images this is enough.

If you decide to use R2:
1. Cloudflare dashboard → **Storage & Databases → R2 Object Storage**. On first use Cloudflare asks you to activate R2 and add a payment method. Read the pricing shown there. Usage inside the free allowance (about 10 GB storage and a monthly number of operations; verify current numbers on the Cloudflare pricing page) is not charged.
2. **Create bucket** → name exactly `toolhub-media` → location Automatic → standard storage class → Create.
3. Leave the bucket **private** (do not enable the public `r2.dev` address or a public custom domain). Images are served through the site's own `/media/...` address, which the Function reads from the bucket.
4. Bind it in Step 4 as `MEDIA`.
5. Optional safety net: in the Cloudflare **Billing** area you can set a usage notification so you are warned before anything is charged.
Images already stored in D1 keep working after you add R2; new uploads then go to R2.

## Step 4: Connect them to the Pages project
Pages project → **Settings → Bindings → Add** (for **Production**):
| Type | Variable name | Value |
|---|---|---|
| D1 database | `DB` | `toolhub-cms` |
| R2 bucket (if you created one) | `MEDIA` | `toolhub-media` |

Leave the **Preview** environment without bindings unless you follow "Testing on the preview deployment" below. Without them, previews cannot open the admin area or show database articles (the safe default).

## Step 5: Protect the admin area with Cloudflare Access
1. Cloudflare dashboard → **Zero Trust**. If asked, choose the **Free** plan and pick a team name, for example `toolhub`. Your team domain is then `toolhub.cloudflareaccess.com`.
2. **Zero Trust → Access → Applications → Add an application → Self-hosted**.
   * Application name: `ToolHub admin`.
   * Domain: your site (for example `toolhub-5a1.pages.dev`), path `admin`. Add a second public hostname row with the same domain and path `api/admin`.
   * Policy: **Allow**, rule **Emails** = your own email address (add other admins here later).
   * Login method: **One-time PIN** (code sent to your email) is enough.
3. Save, then open the application's **Overview** and copy the **Application Audience (AUD) Tag**.

Important: do **not** put `/api/v1` (the external API) behind Access. That API has its own keys.

## Step 6: Tell the site who the admin is
Pages project → **Settings → Variables and Secrets → Add** (Production):
| Name | Value | Type |
|---|---|---|
| `ACCESS_TEAM_DOMAIN` | `toolhub.cloudflareaccess.com` (your team domain, no `https://`) | Text |
| `ACCESS_AUD` | the AUD tag you copied | Secret |
| `ADMIN_EMAILS` | your email address (several: separate with commas) | Text |
| `SITE_URL` | the public origin used in links and the sitemap, for example `https://toolhub-5a1.pages.dev` now, `https://www.example.com` later. Defaults to the built-in site address | Text |
| `SITE_DOMAIN` | the same value; used by the **build** for static pages (canonical URLs, sitemap, tools) | Text |
| `SETTINGS_URL` | `https://toolhub-5a1.pages.dev/api/site-settings`: lets each build read Website settings (see `WEBSITE-SETTINGS.md`; set it after the first deployment of this version) | Text |
| `DEPLOY_HOOK_URL` | optional: Cloudflare Pages deploy hook for the “Publish to all pages” button (`WEBSITE-SETTINGS.md`) | Secret |
| `API_RATE_LIMIT_PER_MINUTE` | optional, default `60` | Text |

Then **Deployments → latest deployment → Retry deployment** so the new bindings and variables take effect.

If any of `ACCESS_TEAM_DOMAIN`, `ACCESS_AUD` or `ADMIN_EMAILS` is missing, `/admin/` refuses everyone (it fails closed).

## Step 7: First sign-in
1. Open `https://your-site/admin/`, enter your email, type the PIN you receive.
2. On the dashboard press **Set up database** (once; safe to press again).
3. Add an author (**Authors & categories**) and a category, then **New article**.
4. Submit `https://your-site/sitemap-blog.xml` in Google Search Console next to the main `sitemap.xml`.

## Where the other guides are
| Topic | File |
|---|---|
| Daily writing and publishing (no Claude Code, no GitHub) | `docs/PUBLISHING-WORKFLOW.md` |
| Connecting an external SEO/writing platform (Muse AI or similar) | `docs/MUSE-AI-INTEGRATION.md` and `docs/CMS-API.md` |
| Rebranding without code (brand, logo, SEO defaults) and the dashboard publish workflow | `WEBSITE-SETTINGS.md` |
| Moving to a custom domain and updating every SEO setting | `DOMAIN-MIGRATION.md` |
| Everything still open, known limits and required configuration | `docs/REMAINING-WORK.md` and `KNOWN-LIMITATIONS.md` |

## Writing and publishing
* **Save draft** keeps it private. **Preview** opens the real page layout in a new tab (admins only, noindex).
* **Publish** makes it public now. Pick a future date first and the button becomes **Schedule**: the article appears automatically at that time (no job needed; pages are checked against the clock on every request).
* **Unpublish** removes it from the site and the sitemap immediately (the address then returns 404).
* Changing an address (slug) of a live article creates an automatic 301 redirect from the old address.
* **Import** accepts pasted or uploaded Markdown (optional front matter: `title`, `description`, `keyword`, `tags`, `category`, `slug`) and HTML. Scripts, styles, iframes, forms and event handlers are stripped. You can also type or paste directly into the editor (paste inserts plain text).
* Images must be uploaded to the **Media** library; images from other websites are removed (the site's security policy would block them anyway).

## Backups and restore (Settings & backup)
Everything below is restricted to signed-in administrators (the same Access check as the rest of the dashboard) and uses only D1, so it stays inside the free tier.

**What a backup contains:** articles (text, SEO fields, status, dates, canonical/noindex, Open Graph, related tools), authors, categories, tags, slug redirects and the list of images (names, alt text, sizes). API key *hashes and secrets are never included*.

**What it does NOT contain: the image files.** A backup JSON only lists the images. The files themselves live in your R2 bucket `toolhub-media` (or, without R2, in the D1 fallback table, which the JSON does not include either). Back them up separately:
* Download important images from **Media** (open the image and save it), keep the originals you uploaded, and/or
* Copy the bucket's objects (Cloudflare dashboard → R2 → `toolhub-media` → Objects) to your computer; keep the same file names.
* When you restore, an article's featured image is re-linked **only if its file is still in storage** (or its row already exists). Otherwise the article is restored without the image and the preview tells you how many are missing. Re-upload the files and choose the image again.

**Download a backup:** Settings & backup → *Download full backup (JSON)*. Do this regularly (for example monthly and before big edits). *Create a stored backup now* keeps a copy inside the database (the newest 10 are kept).

**Restore, step by step**
1. Settings & backup → *Restore from a backup* → choose the `.json` file (max 10 MB, max 200 articles per restore).
2. The file is checked first. If it is not a ToolHub backup, is damaged, has duplicate addresses, bad slugs, invalid dates or unsupported image types, you get a clear error and **nothing is changed**.
3. A **preview** shows how many articles, authors and categories are new, identical, different from what is on the site, or blocked, which fields differ, and how many image files are available. Nothing is written yet.
4. Choose how to treat items that already exist:
   * *Keep what is on the site and only add what is missing* (default, safe), or
   * *Replace existing items with the version in this file*. This needs you to tick a confirmation box and confirm again in a browser prompt.
5. Press **Restore now**. First the current content is saved automatically as a **safety backup** (listed under *Stored safety backups*; download it any time). Then the restore is applied in one transaction: if anything fails, nothing is changed.

**Duplicates:** articles are matched by their address (slug). An identical article is left alone; a different one is skipped or, with confirmation, overwritten in place; an address that is already a redirect for another article is blocked; two entries with the same slug in one file make the file invalid. Authors and categories are matched by slug the same way. IDs from the file are never reused, so restoring never creates duplicate URLs.

**Safety:** restored article text is sanitised exactly like new text (scripts, iframes, event handlers are removed), and API keys are never restored.

**Limits (free-tier):** Cloudflare's free plan limits each request to a small amount of CPU time and a limited number of D1 queries. A restore uses about 20 D1 calls. Restores of a few dozen articles should be fine; very large backups may be rejected by Cloudflare. In that case split the file or use D1 Time Travel. Failed restores leave the site unchanged.

**Other safety nets:** D1 **Time Travel** (D1 → your database → Time Travel) restores the whole database to any minute of the last 30 days. Use it for disasters; use the JSON restore for selective recovery or moving content between sites.

**After upgrading from an earlier version:** open Settings & backup and press **Set up / update database** once. It adds the backup tables (`backups`, `backup_parts`) and the Website settings table (`settings`) and is safe to repeat.

## Changing the brand or the domain later
* **Brand, logo, favicon, contact email, social links, default SEO values:** Admin → **Website settings**, then **Publish to all pages**. See `WEBSITE-SETTINGS.md`.
* **Domain:** change `SITE_DOMAIN` and `SITE_URL` in Cloudflare, add the new hostname to the Access application, rebuild. D1, R2 and articles are untouched. Full steps (redirects, Access, Search Console): `DOMAIN-MIGRATION.md`.

## Free-tier limits (as published by Cloudflare when this was written; please verify on the Cloudflare pricing pages)
| Service | Free allowance (approx.) | Relevance |
|---|---|---|
| Pages Functions / Workers | 100,000 requests per day | Only blog, admin, API and media requests count. Public pages are cached at the edge for 60 s. Static tool pages never invoke a function. |
| D1 | 5 million rows read and 100,000 rows written per day, 5 GB | Plenty for a blog. Rate-limit counters write one row per API call. |
| R2 | 10 GB storage, 1 million writes and 10 million reads per month, no download fees | Needs a payment method on file to activate. |
| Access | free up to 50 users | Only you need it. |

## Troubleshooting
| Symptom | Cause |
|---|---|
| `/admin/` shows “Admin access is not configured” | One of the three Access variables is missing, or you did not redeploy after adding them. |
| `/admin/` shows “Access denied” | The email you signed in with is not in `ADMIN_EMAILS` (check spelling and case). |
| Dashboard says the database is not connected | The `DB` binding is missing for **Production**, or you did not redeploy. |
| “database tables do not exist yet” | Press **Set up database** on the dashboard. |
| Image upload says “Unsupported image” | Only JPEG, PNG, WebP, GIF and AVIF are accepted. SVG is blocked on purpose. |

## Exact names used in this guide
| Item | Production | Preview (testing) |
|---|---|---|
| D1 database | `toolhub-cms` | `toolhub-cms-preview` (a **separate** database, so tests never touch real content) |
| D1 binding (variable name, exact, upper case) | `DB` | `DB` |
| R2 bucket (optional, needs a payment method: skip) | `toolhub-media` | not used (images fall back to D1) |
| R2 binding | `MEDIA` | not set |
| Access application | `ToolHub admin` | `ToolHub admin (preview)` |

## Variables reference
| Name | Required | Where it comes from | Example |
|---|---|---|---|
| `ACCESS_TEAM_DOMAIN` | yes | Zero Trust → Settings → Custom pages / team domain | `toolhub.cloudflareaccess.com` |
| `ACCESS_AUD` | yes | The Access application's Audience (AUD) tag. **Each Access application has its own tag**, so preview and production values differ | 64-character hex string |
| `ADMIN_EMAILS` | yes | Comma-separated emails allowed in | `you@example.com` |
| `SITE_URL` | no | Public origin used in canonical URLs, Open Graph and sitemap at runtime | `https://claude-blog-cms.toolhub-5a1.pages.dev` on preview |
| `API_RATE_LIMIT_PER_MINUTE` | no (default 60) | | `60` |
| `SITE_DOMAIN` | recommended, **build** variable | The domain baked into the static pages at build time (also used at runtime when `SITE_URL` is empty) | `https://www.example.com` |
| `SETTINGS_URL` | recommended, **build** variable | Public address the build reads Website settings from | `https://toolhub-5a1.pages.dev/api/site-settings` |
| `DEPLOY_HOOK_URL` | optional, **secret** | Cloudflare Pages deploy hook used by “Publish to all pages” | `https://api.cloudflare.com/client/v4/pages/webhooks/deploy_hooks/…` |
| `SETTINGS_OPTIONAL` | temporary | `1` lets a build continue with defaults if the settings cannot be loaded (first build only) | `1` |
| `SITE_NAME`, `SITE_TAGLINE`, `SITE_DESCRIPTION`, `CONTACT_EMAIL` | optional | Fallback brand text when no dashboard setting exists | |
`ASSETS` is provided by Pages automatically; do not create it.

## Database schema
You do **not** run SQL by hand: pressing **Set up database** in the dashboard creates everything (safe to repeat). For reference, the tables are:
`schema_info`, `authors`, `categories`, `tags`, `media`, `media_data` (image bytes, only used without R2), `articles`, `article_tags`, `slug_history`, `api_keys` (hashes only), `rate_limits`, `audit_log`, `backups` and `backup_parts` (stored safety backups), `settings` (Website settings) — plus indexes `idx_articles_public`, `idx_articles_category`, `idx_articles_author`, `idx_article_tags_tag`. The exact statements are in `src/cms/schema.js` (all `CREATE TABLE IF NOT EXISTS`, schema version 2).

## Testing on the preview deployment (dashboard only, no paid services)
Goal: try the whole admin on `https://claude-blog-cms.toolhub-5a1.pages.dev` with throwaway data before touching production. Everything below is free. Do **not** add an R2 bucket.

**A. Create a separate preview database**
1. Cloudflare dashboard → **Storage & Databases → D1 SQL database → Create database**.
2. Name: `toolhub-cms-preview`. Leave the location on automatic. Create.

**B. Bind it to the Preview environment only**
1. **Workers & Pages → toolhub → Settings → Bindings → Add → D1 database**.
2. Variable name: `DB`. Database: `toolhub-cms-preview`.
3. Make sure the **Environment** selector (or tab) says **Preview**, not Production. Save.
   (Pages has separate Production and Preview lists; if the page shows both, add it only to the Preview one.)

**C. Protect the preview admin with Access**
1. **Zero Trust → Access → Applications → Add an application → Self-hosted**.
2. Name: `ToolHub admin (preview)`.
3. Public hostname 1: domain `claude-blog-cms.toolhub-5a1.pages.dev`, path `admin`. Add hostname 2: same domain, path `api/admin`.
   Use the **branch** address (it stays the same for every commit on this branch). The per-commit address (`xxxxxxxx.toolhub-5a1.pages.dev`) changes on every push and is not covered.
4. Policy: **Allow**, include **Emails** = your address. Login method: **One-time PIN**. Save.
5. Open the application → **Overview** → copy the **Application Audience (AUD) Tag**. Your team domain is shown under **Zero Trust → Settings → Custom pages** (looks like `<team>.cloudflareaccess.com`).
6. Do not cover `api/v1` or `/blog`.

**D. Add the variables to the Preview environment**
Pages project → **Settings → Variables and Secrets → Add** (choose **Preview**):
- `ACCESS_TEAM_DOMAIN` = your team domain (no `https://`)
- `ACCESS_AUD` = the tag from step C5 (type: Secret)
- `ADMIN_EMAILS` = your email
- `SITE_URL` = `https://claude-blog-cms.toolhub-5a1.pages.dev`

**E. Redeploy so the changes apply**
Bindings and variables only reach **new** deployments. Open **Deployments**, find the latest **Preview** deployment of branch `claude/blog-cms`, **… → Retry deployment** (or push any commit to the branch).

**F. Check it works**
1. Open `https://claude-blog-cms.toolhub-5a1.pages.dev/admin/`. You should now get the Cloudflare sign-in (email → PIN), then the dashboard. The message “Admin access is not configured yet” should be gone. If it persists, one of the three Access variables is missing for **Preview**, or you did not redeploy.
2. Press **Set up database** (once). The dashboard should then show “Image storage: database (no R2)”.
3. **Authors & categories**: add one author and one category.
4. **New article**: title, text, pick the author/category, **Publish**. Open `/blog/` and the article URL: the page source (View source) must contain the title, meta description, canonical, Open Graph and JSON-LD directly.
5. Open `/sitemap-blog.xml`: the article is listed. **Unpublish** it: wait up to 5 minutes and it disappears (the article page itself returns 404 within ~60 s).
6. Upload a small PNG in **Media** (under 1.5 MB), set it as the featured image, add alt text.
7. Optional: **API keys → create** (scopes `articles:read`, `articles:write`), then test with the examples in `docs/CMS-API.md` from any API tool. The key is shown once.
8. Sign out/in with a different email (or a private window with an email not in `ADMIN_EMAILS`): it must be refused.
9. **Verify Website settings** (see `WEBSITE-SETTINGS.md`): open `/api/site-settings` in a private window: it must show `{"settings":{},…}` without signing in. In **Website settings** set a test brand name (for example `Test Brand`), upload a small PNG as the logo and the sharing image, **Save**, then add the build variables `SETTINGS_URL` = `https://claude-blog-cms.toolhub-5a1.pages.dev/api/site-settings` (Preview; add `SETTINGS_OPTIONAL` = `1` for the very first build) and optionally `DEPLOY_HOOK_URL`. Press **Publish to all pages** (or Retry deployment). When the build finishes, the status box turns green; open the home page, a tool page and the article: the header, footer, `<title>` and `og:site_name` show `Test Brand` and the canonical URLs still use the preview domain. Reset the settings afterwards and publish again.

**G. When finished**
Preview data is throwaway: leave it, or delete the database later (D1 → `toolhub-cms-preview` → Settings → Delete). Nothing here touches production. Production setup (above) is only done after you approve the merge.

**Free-tier check for testing:** D1, Pages Functions and Access are all inside their free allowances for this kind of testing. The only item that asks for a card is R2, which this plan avoids.
