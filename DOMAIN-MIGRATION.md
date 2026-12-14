# Domain migration: from `toolhub-5a1.pages.dev` to a custom domain

The site is built to move without losing work. Nothing here is done yet; the domain has not been bought. **Buying a domain is a paid action that needs your approval.**

## What reads the domain
| Place | Source of the domain | Changes when |
|---|---|---|
| Static pages (tools, categories, legal pages), `sitemap.xml`, `robots.txt`, canonical tags, Open Graph, JSON-LD | build variable `SITE_DOMAIN` (falls back to `domain` in `src/config/site.config.js`) | **you redeploy** after changing it |
| Blog pages from the database, `/sitemap-blog.xml`, blog JSON-LD/canonicals | runtime variable `SITE_URL` (falls back to the built-in domain) | next request (cache up to 60 s / 5 min) |
| Open Graph images and logo | root-relative files, prefixed with the domain at build/render time | with the above |
| Cloudflare Access application | its own hostname setting | when you edit the application |
| Per-article custom canonical URL (optional field) | whatever you typed | edit those articles if they point at the old domain |
All internal links are root-relative, so they need no change.

## Step by step (all in web dashboards)
1. **Decide the final brand and domain first.** The name "ToolHub" is temporary; check availability/trademarks before buying (owner decision). If you rebrand, also update `site.name`, the logo files and the legal text (see Rebrand checklist below).
2. **Buy or add the domain.** Easiest: register/transfer it in Cloudflare (Domain Registration; paid, at cost, needs approval) or add an existing domain to Cloudflare (Websites → Add a site → Free plan → change nameservers at your registrar).
3. **Attach it to Pages:** Workers & Pages → toolhub → **Custom domains → Set up a custom domain** → enter `www.example.com` (and the bare `example.com`; Cloudflare adds the DNS records and the certificate automatically). Decide on one canonical form (recommended: `https://www.example.com` or the bare domain, not both) and redirect the other to it (Rules → Redirect Rules → a single redirect from the other hostname).
4. **Set the variables** (Pages → Settings → Variables and Secrets → **Production**):
   - `SITE_DOMAIN` = `https://www.example.com` (build variable; no trailing slash)
   - `SITE_URL` = `https://www.example.com`
5. **Redeploy:** Deployments → latest production deployment → **Retry deployment** (the static pages must be rebuilt with the new `SITE_DOMAIN`).
6. **Redirect the old address:** create a Bulk Redirect or a Redirect Rule from `toolhub-5a1.pages.dev/*` to `https://www.example.com/$1` with status 301. (A `pages.dev` hostname cannot hold redirect rules in your own zone, so use the Pages project's **Settings → Custom domains** redirect where offered, or a `_redirects` file with an absolute `https://www.example.com/:splat 301` line for `/*` in a follow-up pull request. Keep the redirect permanently.)
7. **Access:** Zero Trust → Access → Applications → `ToolHub admin` → add the new hostname with paths `admin` and `api/admin`; keep the old rows until the old address redirects. If the application is changed to a new hostname, the AUD tag stays the same; update `ACCESS_AUD` only if you create a new application.
8. **Verify:** open `/`, a tool page, `/blog/`, `/sitemap.xml`, `/sitemap-blog.xml`, `/robots.txt`; View source and confirm `<link rel="canonical">`, `og:url` and the JSON-LD `url` all show the new domain; confirm both sitemaps list new-domain URLs and `robots.txt` shows the new `Sitemap:` lines.
9. **Google Search Console:** add the new domain as a **Domain property** (DNS TXT record in Cloudflare DNS), submit `https://www.example.com/sitemap.xml` and `https://www.example.com/sitemap-blog.xml`, and use **Settings → Change of address** from the old property if both are verified. Keep the old property for months.
10. **Bing Webmaster Tools:** add the site (you can import it from Search Console) and submit both sitemaps.
11. **Other services:** Pinterest (claim the new domain; set `pinterestVerification` in `site.config.js` if you use the meta tag), Google verification meta tags (`site.config.js`), social profiles and any external links you control.
12. **AdSense/analytics:** both are disabled. Apply for AdSense only with the final domain, update `public/ads.txt`, and only then set the publisher ID in `site.config.js` (a code change that needs approval; consent management is not implemented).
13. **Previews:** after the domain change, `*.pages.dev` branch previews keep working for testing; set `SITE_URL` in the **Preview** environment to the preview address (see ADMIN-SETUP.md) so preview canonicals do not point to production.
14. **Old articles:** open the SEO tab of any article that has a custom canonical or hard-coded old-domain links in its body and update them (the article editor does not rewrite text you typed).

## Rebrand checklist (only if the name changes)
`site.config.js` (name, tagline, email), `public/images/logo.svg`, `public/favicon.svg`, then `node scripts/make-brand-assets.mjs` and `node scripts/make-og-images.mjs`, legal text (`src/content/legal.js`), About page, `titleTemplate` in the CMS shell (follows `site.name` at build), and re-run the full test suite. These are code changes that need a pull request.

## Do not
Do not run two public domains with the same content without a 301 or a canonical; do not delete the old Search Console property early; do not buy the domain before the brand decision.
