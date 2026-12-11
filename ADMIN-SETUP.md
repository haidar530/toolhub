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

## Step 3: Create image storage (R2, optional)
1. **R2 Object Storage → Create bucket**, name `toolhub-media`. Cloudflare asks for a payment method to activate R2. Usage inside the free allowance costs nothing, but it is your decision whether to add a card.
2. **No card? Skip this step.** The dashboard then stores images inside D1 (maximum 1.5 MB each). Connect R2 later and new uploads go to R2 automatically (existing images keep working).

## Step 4: Connect them to the Pages project
Pages project → **Settings → Bindings → Add** (for **Production**):
| Type | Variable name | Value |
|---|---|---|
| D1 database | `DB` | `toolhub-cms` |
| R2 bucket (if you created one) | `MEDIA` | `toolhub-media` |

Leave the **Preview** environment without bindings. Preview deployments then cannot open the admin area or show database articles (this is intentional: only production should have the data and the login).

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
| `SITE_URL` | optional: the public origin used in links and the sitemap, for example `https://www.example.com`. Defaults to the built-in site address | Text |
| `API_RATE_LIMIT_PER_MINUTE` | optional, default `60` | Text |

Then **Deployments → latest deployment → Retry deployment** so the new bindings and variables take effect.

If any of `ACCESS_TEAM_DOMAIN`, `ACCESS_AUD` or `ADMIN_EMAILS` is missing, `/admin/` refuses everyone (it fails closed).

## Step 7: First sign-in
1. Open `https://your-site/admin/`, enter your email, type the PIN you receive.
2. On the dashboard press **Set up database** (once; safe to press again).
3. Add an author (**Authors & categories**) and a category, then **New article**.
4. Submit `https://your-site/sitemap-blog.xml` in Google Search Console next to the main `sitemap.xml`.

## Writing and publishing
* **Save draft** keeps it private. **Preview** opens the real page layout in a new tab (admins only, noindex).
* **Publish** makes it public now. Pick a future date first and the button becomes **Schedule**: the article appears automatically at that time (no job needed; pages are checked against the clock on every request).
* **Unpublish** removes it from the site and the sitemap immediately (the address then returns 404).
* Changing an address (slug) of a live article creates an automatic 301 redirect from the old address.
* **Import** accepts pasted or uploaded Markdown (optional front matter: `title`, `description`, `keyword`, `tags`, `category`, `slug`) and HTML. Scripts, styles, iframes, forms and event handlers are stripped. You can also type or paste directly into the editor (paste inserts plain text).
* Images must be uploaded to the **Media** library; images from other websites are removed (the site's security policy would block them anyway).

## Backups
* **Settings & backup → Download full backup (JSON)** exports all articles, taxonomy, authors and the media list (never API key hashes). Each article also has an **Export Markdown** link.
* D1 keeps 30 days of point-in-time history (Time Travel) that you can restore from the dashboard (D1 → your database → Time Travel).
* Image files are not inside the JSON backup; R2 holds them (or D1 in the fallback mode).

## Changing the domain later (.com)
1. Add the custom domain to the Pages project (Custom domains).
2. In Pages **Settings → Variables and Secrets** set `SITE_DOMAIN` as a **build** variable and `SITE_URL` as a runtime variable to the new origin (for example `https://www.example.com`), and redeploy. Canonical URLs, the sitemaps, Open Graph and structured data all follow it.
3. Update the Access application's domain to the new hostname.
4. Follow `DOMAIN-MIGRATION.md` for redirects and Search Console.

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
