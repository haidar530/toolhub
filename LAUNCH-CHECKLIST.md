# Launch checklist

Owner decisions and tasks before going public. Unchecked means not done.

## Decisions
- [ ] Final brand name and domain (trademark and availability checks).
- [ ] HEIC tools (currently disabled): accept the libheif LGPL terms and re-enable, or leave disabled (LICENSES.md).
- [ ] Approve creating a GitHub repo and deploying to Cloudflare Pages.
- [x] Contact email set to frazhaidarrajpoot@gmail.com (no contact form; add one later if wanted).

## Content and legal
- [ ] Legal drafts reviewed by a qualified person.
- [ ] Blog drafts reviewed and published (or left hidden).
- [ ] Replace placeholder brand images if rebranding.

## Quality
- [ ] Run Firefox and WebKit tests and test on real phones (not done yet).
- [ ] Run Lighthouse and an accessibility review with a screen reader (not done yet).
- [ ] `npm run validate && npm test && npm run build && npm run lint && npm run check-links && npm run test:e2e`.
- [ ] Spot-check 10 tools by hand with real files.

## After deploy
- [ ] Set `site.domain`, rebuild, redeploy.
- [ ] Submit sitemap in Google Search Console and Bing Webmaster Tools.
- [ ] Validate Open Graph / Pinterest rich pins on the live URL.
- [ ] Check CSP in the browser console on the live site (no violations).
