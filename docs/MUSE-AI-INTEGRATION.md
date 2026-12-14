# Connecting Muse AI (or any external SEO/writing platform)

**Status: not done and not verified.** I (the developer assistant) could not check what Muse AI supports, and no account or key exists. Nothing in the site calls Muse AI. This page describes how to connect it **if** it can send articles to a custom REST/webhook endpoint, and the fallback if it cannot.

## What the site offers
A generic JSON API under `/api/v1` (full reference: `docs/CMS-API.md`). It is authenticated with revocable Bearer keys with limited scopes, validated and rate limited. It works with any tool that can send HTTPS requests with a custom header and a JSON body (Zapier, Make, n8n, a script, or an SEO platform's "custom API/webhook" publisher).

## Recommended setup (safest first)
1. **Create a key for drafts only.** Admin → **API keys → Create**: name it `muse-ai`, tick **only** `articles:write` and `media:write`. Copy the token immediately (it is shown once and only a hash is stored). Do **not** give `articles:publish` yet.
2. In the platform's integration screen, enter:
   - Base URL `https://<your-site>/api/v1` (use the final domain after migration)
   - Header `Authorization: Bearer <token>`
   - Create endpoint `POST /articles` with JSON fields from `docs/CMS-API.md` (`title`, `content_html` or `content_md`, `excerpt`, `meta_description`, `seo_title`, `focus_keyword`, `image_alt`, `tags`, `related_tools`, `slug`).
   - Images: `POST /media` (multipart `file` + `alt`, or base64 JSON), then pass the returned `id` as `featured_media_id`.
3. Send one test article. It appears in the dashboard as a **draft** with source `api`. Review it, fix SEO, publish by hand.
4. **Only if you later want automatic publishing:** create a second key with `articles:publish`, or add the scope deliberately, and ideally publish only articles you have reviewed. The platform then calls `POST /articles/{id}/publish`. Keep the key private and revoke it from **API keys** at any time (effective immediately).

## If Muse AI cannot call a custom API
Use the manual route in `docs/PUBLISHING-WORKFLOW.md` (copy/paste or Markdown/HTML import). A WordPress-style or "download file" export from the platform can usually be pasted into **Import**.

## Security notes
Never paste a key into a chat, email or public repository. One key per tool, named after it. Rotate by creating a new key and revoking the old one. The API cannot delete articles, read drafts without `articles:write`, manage keys or users, or touch the admin area. Rate limit: 60 requests/minute per key (variable `API_RATE_LIMIT_PER_MINUTE`).

## Requirements on the Cloudflare side
`/api/v1/*` is authenticated only by API keys (`Authorization: Bearer thk_…`), never by the admin session cookie, so the integration is unaffected by the admin sign-in. (If you ever turn on the optional Cloudflare Access, keep `/api/v1/*` outside it.)

## To verify before relying on it (open tasks)
- Whether Muse AI can send authenticated REST calls or webhooks and in what payload shape (a small field-mapping adapter may be needed; it would be a code change).
- Whether its content arrives as HTML or Markdown (both are accepted).
- Check image handling: images from other sites are removed on save, so images must be uploaded through `/media`.
