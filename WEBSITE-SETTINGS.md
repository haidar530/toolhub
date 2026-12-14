# Website Settings: rebrand and migrate without Claude Code or code changes

Everything in this guide is done in two places: the **admin dashboard** (Website settings) and the **Cloudflare dashboard** (variables, deployments). No source-code edit, GitHub access or Claude Code session is needed.

## What you can change

| Setting | Where | Applies to | Needs a rebuild? |
|---|---|---|---|
| Brand name, tagline, logo, favicon, contact email, social links, default SEO title, default meta description, default social sharing image | Admin → **Website settings** | every page: header, footer, titles, Open Graph, Twitter cards, JSON-LD (`WebSite`, `Organization`, `sameAs`), legal pages, all 108 tools | **Yes: press “Publish to all pages”** |
| **Primary domain** | Cloudflare variables `SITE_DOMAIN` (build) and `SITE_URL` (runtime) | canonical URLs, `og:url`, JSON-LD URLs, `sitemap.xml`, `sitemap-blog.xml`, `robots.txt`, blog pages, API links | `SITE_URL`: next request. `SITE_DOMAIN`: **rebuild** |

The domain is deliberately **not** a dashboard setting. A typo in a dashboard field could point every page at a domain you cannot sign in to; a Cloudflare variable can always be corrected from the Cloudflare dashboard.

The database (D1), image storage (R2 or the D1 fallback) and blog articles do **not** depend on the domain or the brand. Changing either never requires recreating them.

## How it works

1. You save settings in the dashboard. They are stored in the D1 table `settings` (created by *Set up / update database*).
2. The public, read-only address `/api/site-settings` returns those values (they are the same values that appear on every public page, so nothing secret is exposed; it contains no email addresses of admins, keys or tokens).
3. Each Cloudflare Pages build (`npm run build` → `scripts/build.js`) first downloads `SETTINGS_URL`, validates it, then builds every page with those settings and with `SITE_DOMAIN`. If the download fails the build **stops** and Cloudflare keeps the previous deployment live, so an outage can never publish the site with the wrong brand.
4. **Publish to all pages** (dashboard button) asks Cloudflare to start a new build through a *deploy hook*. Without the hook, use *Deployments → Retry deployment* in Cloudflare; the result is identical.
5. The dashboard shows whether the live site uses the saved settings (“Publishing status”) by comparing a fingerprint stored in the build with the saved settings.

Order of precedence for text settings: built-in defaults → `SITE_NAME`, `SITE_TAGLINE`, `SITE_DESCRIPTION`, `CONTACT_EMAIL` variables (optional fallbacks) → dashboard settings.

## One-time setup (Cloudflare dashboard only, free)

Do this after the first deployment that contains this feature and after *Set up / update database* (it adds the `settings` table).

1. **Workers & Pages → your project → Settings → Variables and Secrets → Add** (choose **Production**, and **Preview** if you want previews to use the same brand):

   | Name | Value | Type | Used by |
   |---|---|---|---|
   | `SITE_DOMAIN` | `https://toolhubs24.com` (the built-in default; set it only to override) | Text | build |
   | `SITE_URL` | `https://toolhubs24.com` | Text | runtime (blog, sitemap, API) |
   | `SETTINGS_URL` | `https://toolhub-5a1.pages.dev/api/site-settings` | Text | build |
   | `DEPLOY_HOOK_URL` | the hook URL from step 2 | **Secret** | the *Publish* button |

   Keep `SETTINGS_URL` on the permanent `*.pages.dev` address of the project even after you attach a custom domain: that address does not change when you migrate.
2. **Create the deploy hook:** project → **Settings → Builds → Deploy hooks → Add deploy hook** → name `Publish website settings`, production branch `main` → copy the URL (it starts with `https://api.cloudflare.com/client/v4/pages/webhooks/deploy_hooks/`) and save it as the `DEPLOY_HOOK_URL` secret. Anyone who has this URL can trigger a rebuild, so treat it like a password. Rebuilds are free (the free plan includes 500 builds per month; check Cloudflare's current limits).
3. **First build:** if the first build fails because `/api/site-settings` does not exist yet, temporarily add `SETTINGS_OPTIONAL` = `1` (build variable), retry the deployment, then delete that variable.
4. **Sign-in:** `/api/site-settings` is public by design (the build reads it and it only holds public brand data); only `/api/admin/*` needs a sign-in. If you use the optional Cloudflare Access, do not put `/api/site-settings` behind it.

## Troubleshooting: "Save works but Publish to all pages does not"

Saving only writes to the D1 database (`settings` table). Publishing needs two more things, both set in the Cloudflare dashboard (nothing else, no terminal):

| Symptom | Cause | Fix |
|---|---|---|
| Publish answers **"Publishing from the dashboard is not set up…"** (HTTP 409) | The `DEPLOY_HOOK_URL` secret is missing or not a Cloudflare Pages deploy-hook URL (`https://api.cloudflare.com/client/v4/pages/webhooks/deploy_hooks/…`) | Steps 1-2 above: create the deploy hook, add it as the `DEPLOY_HOOK_URL` **Secret** in the **Production** environment, then redeploy once (variables only apply to new deployments) |
| Publish is accepted and a build runs, but the pages keep the old values | `SETTINGS_URL` is missing, so the build never reads the saved settings | Add `SETTINGS_URL` = `https://toolhub-5a1.pages.dev/api/site-settings` (Text, Production) and redeploy |
| The first build fails with "settings … unreachable" | `/api/site-settings` is not deployed yet on a brand-new project | Step 3 above (`SETTINGS_OPTIONAL` = `1`, once) |
| Variables were added to Preview only | Production and Preview are separate environments | Add them to **Production** (and Preview if wanted) |

The *Publish* button is enabled only when the dashboard reports that `DEPLOY_HOOK_URL` is valid. A stored brand name that equals an earlier name ("AllToolsHub" or "ToolHub") is ignored everywhere (public settings API, build, admin form and publish status), so it can never override the current built-in brand "ToolHubs24". Nothing is deleted from the database; pressing **Save settings** once stores the cleaned values.

## Daily workflow: rebrand the whole site

1. Open **Admin → Website settings**. Fill in any fields (empty = built-in default).
2. Upload the logo, favicon and sharing image with the **Upload image** buttons next to each field (PNG/JPG/WebP; max 1.5 MB when images are kept in D1). Press **Save settings**. Errors are shown per field and nothing is saved until all fields are valid.
3. Press **Publish to all pages** (or Cloudflare → Deployments → *Retry deployment*). Wait 1–3 minutes.
4. Reload **Website settings**: the status box turns green (“The live website uses these settings”).
5. Check the home page, a tool page, a blog article, `/sitemap.xml` and view-source for the canonical tag.

## Rebrand checklist: what updates and what does not

Updates automatically after publishing (**verified by an automated test that builds the whole site, see below**): header and footer brand/logo, favicon link, page titles and title suffix, home page title and description, meta/Open Graph/Twitter tags, `og:site_name`, default sharing image (also used instead of the built-in category images), JSON-LD, footer social links and `sameAs`, contact email in the footer, About, Contact, Privacy, Terms and Disclaimer pages and their mail links, `sitemap.xml`, `robots.txt`, all 108 tool pages, the server-rendered blog pages (shell), PDFs created by the tools (no brand in file metadata).

Does **not** change by itself:
* `apple-touch-icon` and the files in `public/icons` (the PWA/home-screen icons) and the built-in sharing images `public/images/og/*` and `pin-default.png` still show the old name. When you set a *default social sharing image* it replaces the sharing images, so social previews are correct. Replacing the apple-touch/PWA icons needs a file change in the repository (`node scripts/make-brand-assets.mjs` regenerates them from `site.config.js`; it needs Chromium, so it cannot run in the dashboard).
* The legal pages' wording about who runs the site (owner name, country) is text in `src/content/legal.js`. It is a draft for the owner to review and is not a dashboard setting.
* Blog article **bodies** you typed that contain the old brand or an absolute link to the old domain. Use relative links (`/blog/…`, `/image-tools/…`) in new articles; edit old ones in the editor.
* Search-engine and social platform verification tags (Pinterest, Google) are not dashboard settings.
* Google, Bing and social platforms re-crawl on their own schedule; titles in search results can take days or weeks to change.

## Validation and security

* Text is limited and cannot contain `<`, `>` or control characters; email and social links are validated (social links must be `https://`).
* Images must be a path on this site (`/media/…`, `/images/…`) with an allowed extension, or an `https://` address. `javascript:`, `data:`, `http:`, protocol-relative and credential-bearing addresses are rejected, both by the dashboard API and again by the build.
* Only signed-in admins (password + authenticator sign-in) can read or change settings; every change is recorded in the activity log. API keys cannot change settings.
* All values are HTML-escaped when pages are built.
* The deploy hook URL is only called when it matches Cloudflare's deploy-hook address format.

## What was verified and how

`tests/unit/rebrand-build.test.js` builds the **entire** site twice (default settings and a different domain plus full settings) into temporary folders and checks every generated file:
* no page, sitemap, robots file or JSON mentions the old domain or the old brand;
* on all 124 indexable pages canonical, `og:url` and `og:image` use the new domain, `og:site_name` and the header/footer show the new brand, and every JSON-LD URL uses the new domain;
* all 108 published tool pages contain the new brand, logo and sharing image;
* the home page title, description, favicon, social links and email follow the settings; `sitemap.xml` and `robots.txt` contain only new-domain URLs; the SEO audit passes on the rebranded build;
* the build stops on unreachable or invalid settings and on an invalid domain.

`tests/unit/cms-settings.test.js` and `tests/e2e/cms.js` cover the dashboard API (validation, admin-only access, publishing, runtime domain) and the dashboard screens in a real browser. **Not yet verified:** the real Cloudflare deploy hook and the real build on Cloudflare's servers: this is checked during the preview setup in `ADMIN-SETUP.md` (step “Verify Website settings”).

## Troubleshooting

| Symptom | Fix |
|---|---|
| Build fails with “dashboard settings could not be loaded” | Check `SETTINGS_URL` opens in a browser and shows JSON starting with `{"settings"`. Make sure nothing (such as Cloudflare Access) protects it. Add `SETTINGS_OPTIONAL=1` only as a temporary workaround. |
| “Publishing from the dashboard is not set up” | Add the `DEPLOY_HOOK_URL` secret, redeploy once. Or use *Retry deployment*. |
| Status stays “not on the live pages yet” after publishing | The build may still be running or may have failed; open Deployments and read the build log. A failed build leaves the old site live. |
| Logo or favicon is broken after publishing | The saved path must exist (upload it in the same dashboard) and be PNG/JPG/WebP/GIF (logo may also be SVG, favicon ICO/SVG). |
| Warning about a domain mismatch | `SITE_URL` and the domain used for the last build differ. Make `SITE_DOMAIN` and `SITE_URL` equal, then rebuild. |
