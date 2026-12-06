# AdSense readiness checklist

Ads are **disabled** (`src/config/ads.config.js`: `enabled:false`, `publisherId:''`). No ad script, no empty boxes. Do not invent a publisher ID.

## Before applying
- [ ] Final domain and brand chosen and live (see DOMAIN-MIGRATION.md).
- [ ] Privacy, Terms, Disclaimer, About and Contact reviewed by the owner, with a real contact address.
- [ ] 15 blog drafts reviewed and rewritten in the owner's voice, then published with real dates (draft:false).
- [ ] Enough original content per tool page (each tool page has unique what/how/FAQ/limits text).
- [ ] Site has traffic history; Google may reject very new, thin sites.
- [ ] No copyrighted or misleading content; all claims verified.

## Technical steps after approval
- [ ] Add a consent solution (EEA/UK/Switzerland need a Google-certified CMP) and set `requireConsent`.
- [ ] Set `publisherId`, fill slot IDs, set `enabled:true`.
- [ ] Extend the CSP deliberately for Google's script/frame/connect hosts in `scripts/build.js`.
- [ ] Add `ads.txt` via `ads.adsTxt`.
- [ ] Update Privacy Policy for advertising cookies.
- [ ] Verify layout shift stays low (reserve space only where an ad actually renders).
- [ ] Re-run `npm run lint` (it fails if ad markup appears while disabled; adjust that rule when enabling).
