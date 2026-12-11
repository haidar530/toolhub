# Domain migration strategy

The site is built to move from a free `*.pages.dev` address to a custom domain without losing work.

1. **Single source of truth**: the origin lives in `site.config.js` (`domain`). Canonical URLs, sitemap, robots.txt, Open Graph and JSON-LD all read it. All internal links are root-relative.
2. **Before buying anything** (needs owner approval): check trademark and domain availability for the final brand name; the current name "ToolHub" is temporary.
3. **Switch**: add the custom domain in Cloudflare Pages, change `site.domain` (and `site.name` if rebranding), rebuild, deploy.
4. **Redirects**: put a permanent redirect from every old `pages.dev` URL to the same path on the new domain (Cloudflare Pages custom-domain redirect, or a bulk redirect). Keep it as long as possible.
5. **Search Console**: add the new domain as a property, submit the new sitemap, and use "Change of address" if both are verified.
6. **Pinterest**: claim the new domain; existing pins to the old URLs keep working through the redirects.
7. **AdSense**: apply with the final domain, not the temporary one. Update `ads.txt`.
8. **Rebrand checklist**: `site.config.js`, `public/images/logo.svg`, `public/favicon.svg`, then `node scripts/make-brand-assets.mjs`, legal text, About page.

## Blog CMS
Set the build variable `SITE_DOMAIN` and the runtime variable `SITE_URL` to the new origin and redeploy (see `ADMIN-SETUP.md`). Also point the Cloudflare Access application at the new hostname and submit both `/sitemap.xml` and `/sitemap-blog.xml`.
