# Blog CMS and admin dashboard: setup guide

Everything below is done in the **Cloudflare dashboard**, the **GitHub website** and your browser. No command window is needed. Menu names in Cloudflare change from time to time; if a label differs slightly, look for the closest match.

> Nothing is switched on until you merge the pull request and complete these steps. Nothing here needs a paid plan, but see "Free-tier limits" for the one place Cloudflare asks for a payment method (R2).

## How it works (short version)
* The site stays static and fast. Only `/blog/*`, `/admin/*`, `/api/*`, `/media/*` and `/sitemap-blog.xml` run Cloudflare **Pages Functions**.
* Articles live in a **D1** database. Public article pages are rendered on the server from D1, so every page already contains its full text and SEO tags when it arrives (no JavaScript needed to read it).
* Images go to an **R2** bucket (or, without R2, into D1 up to 1.5 MB each).
* **Built-in sign-in** (free, no card): password + authenticator-app code. Your credentials are generated in your own browser and stored as two Cloudflare **secrets**; D1 stores only hashed sessions and counters. There is no public registration. Cloudflare Access is optional and **not needed** (Cloudflare asks for a payment method to activate it). Details: `AUTH-SECURITY.md`.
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

## Step 5: Create your sign-in credentials (in your browser, nothing is sent anywhere)
1. Open `https://your-site/auth-setup/` (on the preview: `https://claude-blog-cms.toolhub-5a1.pages.dev/auth-setup/`). The page is public but only runs JavaScript in your browser; it makes no requests and stores nothing. The values it makes are useless to anyone without access to your Cloudflare account.
2. **Step 1:** enter your e-mail and press **Generate a strong password** (or type your own, at least 14 characters). Press **Continue**.
3. **Step 2:** scan the QR code with an authenticator app (Google Authenticator, Microsoft Authenticator, Aegis, 1Password …), or type the manual key. Enter the 6-digit code. The page refuses to go on until the code is right, so you cannot lock yourself out with a mistyped QR.
4. **Step 3:** the page shows two secrets, your password and 10 recovery codes. **Save the password and recovery codes in a password manager (or print them) now**; they are shown once. Never put any of these in GitHub, e-mail or chat.

## Step 6: Add the secrets and settings in Cloudflare
Pages project → **Settings → Variables and Secrets → Add** (Production, and separately Preview for testing; **use different credentials for each** by running Step 5 twice):
| Name | Value | Type |
|---|---|---|
| `AUTH_SECRET` | the first value from the setup page | **Secret** |
| `ADMIN_CREDENTIALS` | the second value from the setup page (one long line starting with `{`) | **Secret** |
| `SITE_URL` | the public origin used in links and the sitemap, for example `https://toolhub-5a1.pages.dev` now, `https://www.example.com` later | Text |
| `SITE_DOMAIN` | the same value; used by the **build** for static pages | Text |
| `SETTINGS_URL` | `https://toolhub-5a1.pages.dev/api/site-settings` (see `WEBSITE-SETTINGS.md`; set after the first deployment of this version) | Text |
| `DEPLOY_HOOK_URL` | optional: Pages deploy hook for “Publish to all pages” | Secret |
| `API_RATE_LIMIT_PER_MINUTE` | optional, default `60` | Text |

Then **Deployments → latest deployment → Retry deployment** so the secrets and bindings take effect. If `AUTH_SECRET` or `ADMIN_CREDENTIALS` is missing or malformed, `/admin/` and `/api/admin/*` refuse everybody (fails closed).

## Step 7: First sign-in
1. Open `https://your-site/admin/`. You are sent to `/admin-login/`. Enter e-mail, password and the current 6-digit code.
2. On the dashboard open **Settings & backup** and press **Set up database** (once; safe to repeat). The first sign-in already creates the sign-in tables by itself.
3. Add an author (**Authors & categories**) and a category, then **New article**.
4. Submit `https://your-site/sitemap-blog.xml` in Google Search Console next to the main `sitemap.xml`.
5. Use **Sign out** (this device) or **Sign out everywhere** (all devices) when you finish on a shared computer.

## Account recovery and password reset
Credentials live in Cloudflare, so **the owner of the Cloudflare account is the recovery authority**. There is no “forgot password” e-mail (that would be a way in for attackers).
| Situation | What to do |
|---|---|
| Lost phone / authenticator | Sign in with the password and **one recovery code** (use “Use a recovery code instead”). Then run Step 5 again to get a new authenticator and new recovery codes, and replace both secrets (Step 6) + redeploy. |
| Forgot the password | Run Step 5 again (new password + new authenticator + new recovery codes), replace the two secrets in Cloudflare, redeploy. Old sessions stop working because the signing secret changed. |
| Lost password **and** all recovery codes, or phone | Same as above: you do not need the old credentials, only access to the Cloudflare dashboard. |
| Suspect a leak | Same as above. Also use **Sign out everywhere** if you can still sign in, and revoke API keys. |
| Locked out by too many attempts | Wait 15 minutes. |
Replacing `AUTH_SECRET` invalidates every session and every recovery code. Nothing else (articles, images, API keys, backups, settings) is touched.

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
Everything below is restricted to signed-in administrators (the same sign-in as the rest of the dashboard) and uses only D1, so it stays inside the free tier.

**What a backup contains:** articles (text, SEO fields, status, dates, canonical/noindex, Open Graph, related tools), authors, categories, tags, slug redirects and the list of images (names, alt text, sizes). API key *hashes and secrets are never included*.

**What it does NOT contain: the image files.** A backup JSON only lists the images. The files themselves live in your R2 bucket `toolhub-media` (or, without R2, in the D1 fallback table, which the JSON does not include either). Back them up separately:
* Download important images from **Media** (open the image and save it), keep the originals you uploaded, and/or
* Copy the bucket's objects (Cloudflare dashboard → R2 → `toolhub-media` → Objects) to your computer; keep the same file names.
* When you restore, an article's featured image is re-linked **only if its file is still in storage** (or its row already exists). Otherwise the article is restored without the image and the preview tells you how many are missing. Re-upload the files and choose the image again.

**Download a backup:** Settings & backup → *Download full backup (JSON)*. Do this regularly (for example monthly and before big edits). *Create a stored backup now* keeps a copy inside the database (the newest 10 are kept).

**Restore, step by step**
1. Settings & backup → *Restore from a backup* → choose the `.json` file (max 10 MB, max 200 articles per restore).
2. The file is checked first. If it is not a ToolHubs24 backup, is damaged, has duplicate addresses, bad slugs, invalid dates or unsupported image types, you get a clear error and **nothing is changed**.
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
* **Domain:** change `SITE_DOMAIN` and `SITE_URL` in Cloudflare, rebuild, and sign in again on the new host (the sign-in has nothing domain-specific to reconfigure; cookies are bound to the host). D1, R2 and articles are untouched. Full steps (redirects, Access, Search Console): `DOMAIN-MIGRATION.md`.

## Free-tier limits (as published by Cloudflare when this was written; please verify on the Cloudflare pricing pages)
| Service | Free allowance (approx.) | Relevance |
|---|---|---|
| Pages Functions / Workers | 100,000 requests per day | Only blog, admin, API and media requests count. Public pages are cached at the edge for 60 s. Static tool pages never invoke a function. |
| D1 | 5 million rows read and 100,000 rows written per day, 5 GB | Plenty for a blog. Rate-limit counters write one row per API call. |
| R2 | 10 GB storage, 1 million writes and 10 million reads per month, no download fees | Needs a payment method on file to activate. |
| Built-in sign-in | uses D1 and Functions only | A few rows per sign-in. |

## Troubleshooting
| Symptom | Cause |
|---|---|
| `/admin/` shows “Admin sign-in is not configured” | `AUTH_SECRET` or `ADMIN_CREDENTIALS` is missing, was pasted incompletely, or you did not redeploy. |
| Sign-in says “Sign-in failed” | One of e-mail, password or code is wrong (the page never says which). Codes work once: wait for the next one. Check the phone clock is automatic. |
| “Too many sign-in attempts” | Wait 15 minutes. |
| Dashboard says the database is not connected | The `DB` binding is missing for **Production**, or you did not redeploy. |
| “database tables do not exist yet” | Press **Set up database** on the dashboard. |
| Saving or uploading says “The request to … could not be completed” (this replaced the old browser message “Failed to fetch”) | The browser got no answer from `/api/admin/…` on the address you are using. Check, in this order: (1) you opened the admin on the primary domain (`https://toolhubs24.com/admin/`), not an old bookmark such as the `pages.dev` address; (2) **Cloudflare → your domain → Rules → Redirect Rules** has no rule that redirects `/api/*` (or the whole `pages.dev` host) to another address: the admin and its API must answer on the same host; (3) **Security → WAF / Bot Fight Mode / rate-limiting rules** are not blocking `/api/admin/*` (Security → Events shows what was blocked); (4) disable browser extensions or a VPN/firewall for the site and retry. Nothing is changed when a save fails. |
| The message says “The server redirected this request” | A redirect rule or the wrong host: see the previous row. A redirect to another domain cannot carry your sign-in cookie. |
| Image upload says “Unsupported image” | Only JPEG, PNG, WebP, GIF and AVIF are accepted. SVG is blocked on purpose. |

## Exact names used in this guide
| Item | Production | Preview (testing) |
|---|---|---|
| D1 database | `toolhub-cms` | `toolhub-cms-preview` (a **separate** database, so tests never touch real content) |
| D1 binding (variable name, exact, upper case) | `DB` | `DB` |
| R2 bucket (optional, needs a payment method: skip) | `toolhub-media` | not used (images fall back to D1) |
| R2 binding | `MEDIA` | not set |
| Sign-in secrets | `AUTH_SECRET`, `ADMIN_CREDENTIALS` (generated once) | the same names, **different values** (generate separately) |

## Variables reference
| Name | Required | Where it comes from | Example |
|---|---|---|---|
| `AUTH_SECRET` | yes, **secret** | `/auth-setup/` (generated in your browser) | 43-character random text |
| `ADMIN_CREDENTIALS` | yes, **secret** | `/auth-setup/` | JSON with the hashed password, authenticator seed and recovery-code hashes |
| `ACCESS_TEAM_DOMAIN`, `ACCESS_AUD`, `ADMIN_EMAILS` | no | Only for the optional Cloudflare Access mode (needs a payment method); ignored once password sign-in is configured | |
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
`schema_info`, `authors`, `categories`, `tags`, `media`, `media_data` (image bytes, only used without R2), `articles`, `article_tags`, `slug_history`, `api_keys` (hashes only), `rate_limits`, `audit_log`, `auth_sessions`, `auth_totp_used`, `auth_recovery_used` (sign-in state, hashed), `backups` and `backup_parts` (stored safety backups), `settings` (Website settings) — plus indexes `idx_articles_public`, `idx_articles_category`, `idx_articles_author`, `idx_article_tags_tag`. The exact statements are in `src/cms/schema.js` (all `CREATE TABLE IF NOT EXISTS`, schema version 4).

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

**C. Create the preview sign-in credentials**
1. Open `https://claude-blog-cms.toolhub-5a1.pages.dev/auth-setup/` and complete the three steps (Step 5 above). Use a different password from production.

**D. Add the secrets to the Preview environment**
Pages project → **Settings → Variables and Secrets → Add** (choose **Preview**):
- `AUTH_SECRET` (type: Secret) = first value from the setup page
- `ADMIN_CREDENTIALS` (type: Secret) = second value
- `SITE_URL` = `https://claude-blog-cms.toolhub-5a1.pages.dev`

**E. Redeploy so the changes apply**
Bindings and variables only reach **new** deployments. Open **Deployments**, find the latest **Preview** deployment of branch `claude/blog-cms`, **… → Retry deployment** (or push any commit to the branch).

**F. Check it works**
1. Open `https://claude-blog-cms.toolhub-5a1.pages.dev/admin/`. You should land on `/admin-login/`; sign in with e-mail, password and the authenticator code, then you see the dashboard. If it says sign-in is not configured, a secret is missing for **Preview** or you did not redeploy.
2. Press **Set up database** (once). The dashboard should then show “Image storage: database (no R2)”.
3. **Authors & categories**: add one author and one category.
4. **New article**: title, text, pick the author/category, **Publish**. Open `/blog/` and the article URL: the page source (View source) must contain the title, meta description, canonical, Open Graph and JSON-LD directly.
5. Open `/sitemap-blog.xml`: the article is listed. **Unpublish** it: wait up to 5 minutes and it disappears (the article page itself returns 404 within ~60 s).
6. Upload a small PNG in **Media** (under 1.5 MB), set it as the featured image, add alt text.
7. Optional: **API keys → create** (scopes `articles:read`, `articles:write`), then test with the examples in `docs/CMS-API.md` from any API tool. The key is shown once.
8. Security check: in a private window `/admin/` must redirect to the login page and `/api/admin/articles` must answer 401. Use **Sign out**, then reload `/admin/`: you must be asked to sign in again. Entering a wrong code must give only “Sign-in failed”.
9. **Verify Website settings** (see `WEBSITE-SETTINGS.md`): open `/api/site-settings` in a private window: it must show `{"settings":{},…}` without signing in. In **Website settings** set a test brand name (for example `Test Brand`), upload a small PNG as the logo and the sharing image, **Save**, then add the build variables `SETTINGS_URL` = `https://claude-blog-cms.toolhub-5a1.pages.dev/api/site-settings` (Preview; add `SETTINGS_OPTIONAL` = `1` for the very first build) and optionally `DEPLOY_HOOK_URL`. Press **Publish to all pages** (or Retry deployment). When the build finishes, the status box turns green; open the home page, a tool page and the article: the header, footer, `<title>` and `og:site_name` show `Test Brand` and the canonical URLs still use the preview domain. Reset the settings afterwards and publish again.

**G. When finished**
Preview data is throwaway: leave it, or delete the database later (D1 → `toolhub-cms-preview` → Settings → Delete). Nothing here touches production. Production setup (above) is only done after you approve the merge.

**Free-tier check for testing:** D1 and Pages Functions are inside their free allowances for this kind of testing. The only item that asks for a card is R2, which this plan avoids.
