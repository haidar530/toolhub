# Domain migration: from `toolhub-5a1.pages.dev` to a permanent domain

> **Status:** the permanent domain is now `https://toolhubs24.com` and it is the built-in default (`src/config/site.config.js`). In Cloudflare Pages set `SITE_DOMAIN` and `SITE_URL` to `https://toolhubs24.com` (Production), keep `SETTINGS_URL` on either address that serves `/api/site-settings`, redeploy, and make sure no Cloudflare redirect rule sends `/api/*` or the admin pages to a different host. Preview deployments keep working on their own `*.pages.dev` addresses (canonical links point to the primary domain).

The site moves without losing any work: the **D1 database, the R2 bucket (or D1 image storage), blog articles, API keys and settings stay exactly as they are**. Only variables, Cloudflare Access, DNS/custom-domain settings, redirects and Search Console change. **Buying a domain is a paid action that needs your approval.** Rebranding (name, logo, SEO defaults) is separate and needs no domain change: see `WEBSITE-SETTINGS.md`.

## What reads the domain
| Place | Source of the domain | Changes when |
|---|---|---|
| Static pages (all 108 tools, categories, legal pages), `sitemap.xml`, `robots.txt`, canonical tags, Open Graph, JSON-LD | build variable `SITE_DOMAIN` | **you rebuild** (Deployments → Retry deployment, or *Publish to all pages*) |
| Blog pages from the database, `/sitemap-blog.xml`, blog JSON-LD/canonicals, REST API links | runtime variable `SITE_URL` (then `SITE_DOMAIN`, then the build's domain) | next request (cache up to 60 s) |
| Build reading the dashboard settings | `SETTINGS_URL` (keep it on the permanent `https://toolhub-5a1.pages.dev/api/site-settings` address) | never needs to change |
| Open Graph/logo images | root-relative files, prefixed with the domain when built/rendered | with the above |
| Admin sign-in (password + authenticator) | nothing: secrets are not tied to a domain | you sign in again on the new host |
| Per-article canonical URL (optional field) and links typed inside articles | whatever you typed | edit those articles if they use the old domain |
Internal links are root-relative, so they follow whatever domain serves the page. The admin dashboard shows the domain it uses and warns when `SITE_URL` and the last build disagree (Admin → Website settings → *Primary domain*).

## Step by step (Cloudflare dashboard only)
1. **Decide brand and domain first.** "ToolHubs24" is the current name; check availability/trademarks before buying (owner decision). A rebrand is done under Admin → Website settings.
2. **Buy or add the domain** (paid, needs your approval). Easiest: Cloudflare → **Domain Registration** (sold at cost) or **Websites → Add a site** for a domain bought elsewhere (Free plan; then change the name servers at the registrar).
3. **Attach it to Pages:** Workers & Pages → your project → **Custom domains → Set up a custom domain** → `www.example.com` (and `example.com`). Cloudflare creates the DNS record and the TLS certificate. Choose one as primary; the other redirects to it (step 6).
4. **Update the variables** (Settings → Variables and Secrets, **Production**): `SITE_DOMAIN` = `https://www.example.com` and `SITE_URL` = `https://www.example.com` (no trailing slash, no path). Leave `SETTINGS_URL` unchanged. Do the same in **Preview** only if previews should use it (usually leave previews on their own `*.pages.dev` address).
5. **Rebuild:** Deployments → latest production deployment → **Retry deployment** (or Admin → Website settings → **Publish to all pages**). The static pages must be rebuilt for the new `SITE_DOMAIN`.
6. **Redirects:**
   * Old `*.pages.dev` address: redirect rules cannot be attached to a `pages.dev` hostname (it is not in your Cloudflare zone), and a `_redirects` file cannot depend on the hostname. Leave the old address working: every page's canonical URL and the sitemaps already point to the new domain, which is what search engines follow. (Optional, needs a code change and your approval: a small Pages Function that 301-redirects requests whose host is the old address.)
   * `www` ↔ apex: Rules → **Redirect Rules** (or *Bulk Redirects*): from the non-primary host to `https://www.example.com/$1`, status 301, preserve query string.
   * Changed article slugs are redirected automatically from the database; tool URLs do not change.
7. **Admin sign-in:** nothing to change. The credentials are Cloudflare secrets (`AUTH_SECRET`, `ADMIN_CREDENTIALS`) and the session cookie is bound to whichever host you open, so just sign in again on the new domain (sessions on the old domain stay on the old domain). If you still run Cloudflare Access (optional), add the new hostname to its application.
8. **Verify:** open `/`, a tool page, `/blog/`, `/sitemap.xml`, `/sitemap-blog.xml`, `/robots.txt`; View source and confirm `<link rel="canonical">`, `og:url`, the sitemap `<loc>` lines and the JSON-LD `url` all show the new domain; confirm the admin shows the new domain and no warnings.
9. **Google Search Console:** add the new domain as a **Domain property** (DNS TXT record in Cloudflare DNS), submit `https://www.example.com/sitemap.xml` and `https://www.example.com/sitemap-blog.xml`. The **Change of address** tool needs a 301 redirect from the old site, which `pages.dev` cannot provide, so rely on the canonical tags and the new sitemaps instead. Keep the old property for several months.
10. **Bing Webmaster Tools:** add the site (import from Search Console) and submit both sitemaps.
11. **Other services:** Pinterest (claim the new domain), Google/Pinterest verification tags (`pinterestVerification`, verification meta tags are in `src/config/site.config.js`: a code change), social profiles and any external links you control.
12. **AdSense/analytics:** both are disabled. Apply for AdSense only with the final domain, update `public/ads.txt`, then set the publisher ID in `site.config.js` (a code change that needs approval; consent management must be added first).
13. **Previews:** `*.pages.dev` branch previews keep working; set `SITE_URL` in the **Preview** environment to the preview address so preview canonicals do not point at production.
14. **Old articles:** check any article with a custom canonical URL or typed absolute links to the old domain and update them in the editor.

## Rollback
Set `SITE_DOMAIN`/`SITE_URL` back to the previous value and retry the deployment. Nothing else was changed in D1/R2.

## Do not
Do not run two public domains with the same content without a redirect or canonical; do not delete the old Search Console property early; do not buy the domain before the brand decision; do not put `SETTINGS_URL` on a hostname you may later remove.
