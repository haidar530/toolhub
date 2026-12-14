# External REST API (`/api/v1`)

A small, platform-independent JSON API so an SEO or content-writing tool can create drafts and (with explicit permission) publish. **No assumption is made about any particular product.** Whether a given tool (for example Muse AI) can call a custom REST API like this has **not been verified**; if it cannot, use the manual workflow at the end.

Base URL: `https://<your-site>/api/v1`. HTTPS only. All bodies are JSON (`Content-Type: application/json`) except multipart image upload.

## Authentication
Create a key in the dashboard (**API keys**). The key (`thk_xxxxxxxx_…`) is shown **once**; only its SHA-256 hash is stored. Send it as `Authorization: Bearer <key>`. Revoke it at any time in the dashboard (effective immediately).

| Scope | Allows |
|---|---|
| `articles:read` | Read **published** articles and categories |
| `articles:write` | Create **drafts**, read a draft by id, update drafts, update SEO metadata |
| `articles:publish` | Publish, schedule and unpublish; create/modify already-live articles |
| `media:write` | Upload images |

Without `articles:publish`, a request that sets `status: "published"` or edits a live article returns `403`. The API cannot delete articles or manage keys/users.

## Rate limits
60 requests per minute per key (configurable with `API_RATE_LIMIT_PER_MINUTE`); 20 per minute per IP for unauthenticated or malformed requests. Exceeding returns `429` with `Retry-After: 60`.

## Errors
`{"error": "message", "details": ["…"]}` with status 400 (bad JSON), 401 (missing/invalid/revoked key), 403 (missing scope), 404, 409 (slug already used), 413 (too large), 415 (unsupported image), 422 (validation), 429, 503 (not configured).

## Endpoints
| Method and path | Scope | Purpose |
|---|---|---|
| `GET /articles?page=&per_page=&q=` | read | List published articles |
| `GET /articles/by-slug/{slug}` | read | Get one published article |
| `GET /categories` | read | Categories with published articles |
| `POST /articles` | write (+publish for `status:"published"`) | Create a draft |
| `GET /articles/{id}` | write | Read any article incl. drafts |
| `PUT /articles/{id}` | write (+publish if live) | Update content/fields |
| `PUT /articles/{id}/seo` | write (+publish if live) | Update only SEO fields |
| `POST /articles/{id}/publish` | publish | Publish now, or `{"at":"2026-12-24T09:00:00Z"}` to schedule |
| `POST /articles/{id}/unpublish` | publish | Back to draft |
| `POST /media` | media:write | Upload an image (multipart `file`, `alt`; or JSON `{filename, alt, data_base64}`) |

### Article fields
`title` (required, ≤200), `slug`, `excerpt` (≤300), `content_html` **or** `content_md` (sanitized on save; Markdown front matter is supported), `seo_title` (≤70), `meta_description` (≤320), `focus_keyword`, `canonical_url`, `og_title`, `og_description`, `robots_index` (boolean), `image_alt`, `featured_media_id` (from `/media`), `author_id`, `category_id`, `tags` (≤12 names), `related_tools` (≤6 tool slugs from the site, used for internal links), `status` (`draft`|`published`), `published_at` (ISO date; a future date schedules).

## Examples
```bash
# 1. Upload a featured image
curl -X POST https://example.com/api/v1/media -H "Authorization: Bearer $KEY" -F file=@cover.png -F alt="Compressing a photo"
# 2. Create a draft
curl -X POST https://example.com/api/v1/articles -H "Authorization: Bearer $KEY" -H "Content-Type: application/json" \
  -d '{"title":"How to compress images","content_md":"# How to compress images\n\nText…","meta_description":"…","focus_keyword":"compress images","featured_media_id":1,"image_alt":"…","related_tools":["image-compressor"]}'
# 3. Update SEO only
curl -X PUT https://example.com/api/v1/articles/12/seo -H "Authorization: Bearer $KEY" -H "Content-Type: application/json" -d '{"seo_title":"…","meta_description":"…"}'
# 4. Publish (needs articles:publish)
curl -X POST https://example.com/api/v1/articles/12/publish -H "Authorization: Bearer $KEY" -H "Content-Type: application/json" -d '{}'
```
Articles created through the API are marked `source: "api"` and appear in the dashboard like any other draft.

## Manual alternative (no API needed)
1. In the dashboard choose **Articles → Import Markdown / HTML**, paste or upload the text from your writing tool (Markdown with optional front matter such as `title`, `description`, `keyword`, `tags`).
2. It becomes a **draft**. Check the SEO checklist, add the featured image and alt text, preview, then publish.
Or paste straight into the editor (plain-text paste) and format with the toolbar.
