# Blog guide: adding, editing and publishing articles

Articles are plain text files in `content/blog/`. One file = one article. You never edit HTML.

**Important:** all 15 existing articles are drafts (`draft: true`). Drafts are never built into the live site, never appear in the sitemap and the Blog link is hidden in the menu until at least one article is published. Do not publish anything until you have read and approved it.

## The short version

1. `npm run blog:new -- "Your article title"` creates `content/blog/your-article-title.md`.
2. Open that file and write. Keep `draft: true` while you work.
3. `npm run blog:preview` builds a preview **including drafts** and serves it at http://localhost:4173/blog/ .
4. `npm run blog:check` lists every article and reports mistakes (missing description, unknown tool, missing image, and so on).
5. To publish, change `draft: true` to `draft: false` and add `date: 2026-01-31` (today's date, `YYYY-MM-DD`).
6. Commit and push. Cloudflare Pages builds and deploys automatically when the change reaches `main`.

## The top of the file (front matter)

The block between the two `---` lines holds the settings.

```yaml
---
title: "How to Compress a PDF"            # required, becomes the page heading
description: "One or two sentences, about 120-160 characters."   # required, used in search results
category: PDF Tools                         # one of the 9 site categories (see below)
tools: [compress-pdf, merge-pdf]            # tool slugs to link at the end of the article
draft: false                                # true = hidden
date: 2026-01-31                            # required to publish; a future date = scheduled, not shown yet
---
```

Optional settings:

| Key | What it does |
|---|---|
| `updated` | Date of the last substantial edit (`YYYY-MM-DD`), shown on the page and in structured data. |
| `featured: true` | Shows the article in the large "featured" slot on the blog index. |
| `imageAlt` | Description of the featured image. **Required when an image exists.** |
| `imageCaption` | Optional caption under the image. |
| `seoTitle` | Custom `<title>` when it should differ from `title`. |
| `keywords` | List such as `[compress pdf, reduce pdf size]`. Use only terms that are really covered. |
| `canonical` | Only if the content is first published elsewhere. Normally leave out. |
| `noindex: true` | Publish the page but ask search engines not to list it. It is also left out of the sitemap. |
| `slug` | Overrides the file name as the URL. Normally leave out. |
| `icon` | Icon name used on the card when there is no image. |

Categories: Image Tools, PDF Tools, Calculators, Text Tools, SEO Tools, Design Tools, Business and Marketing Tools, Utility Tools, Developer Tools.

Tool slugs are the last part of a tool URL: `https://toolhub-5a1.pages.dev/compress-pdf/` has the slug `compress-pdf`. A wrong slug is reported by `npm run blog:check` and stops the build, so mistakes cannot go live.

## Writing the article

Under the front matter write normal Markdown. Supported:

- `## Heading` and `### Sub-heading`. Do not use `# ` (the title is already the H1). Headings automatically build the table of contents.
- Paragraphs separated by a blank line.
- Lists (`- item`, `1. item`), quotes (`> text`), a line `---`.
- `**bold**`, `*italic*`, `` `code` ``, `[link text](https://example.com)`.
- Code blocks fenced with three backticks.
- Images: `![Alt text](/images/blog/my-picture.webp "Optional caption")`.

Raw HTML is not allowed (it is shown as text). This keeps the site safe.

Reading time is calculated automatically from the word count. Do not add statistics, reviews or claims you cannot support.

## Featured image

The featured image appears on the blog index, at the top of the article and in link previews (Open Graph, X/Twitter).

1. Pick a picture you own or have the right to use. Do not hotlink or copy images from other sites.
2. Run `npm run blog:image -- path/to/picture.jpg your-article-slug`.
   It crops to 1200 x 630 pixels and saves `public/images/blog/your-article-slug.webp`.
3. Add `imageAlt: "Short description of what the picture shows"` to the front matter.

The file name must match the article slug exactly; the site finds it automatically. If you delete the file, the article simply shows the default icon card. Keep images under about 100 KB.

## Draft, published and scheduled

| State | Front matter | Result |
|---|---|---|
| Draft | `draft: true` (or no `date`) | Not built, not in sitemap. |
| Scheduled | `draft: false`, `date` in the future | Not built until that date. The site is rebuilt on each deploy, so push or retrigger a deploy on or after the date. |
| Published | `draft: false`, `date` today or earlier | Built, listed in the blog index and the sitemap. |

## Editing and unpublishing

- Edit the Markdown file, optionally set `updated:`, commit and push.
- To take an article down, set `draft: true` again and push. It disappears from the next deploy.

## Publishing steps with git

```bash
git checkout -b blog/my-article
git add content/blog public/images/blog
git commit -m "Add article: My article"
git push -u origin blog/my-article
```

Open a pull request into `main`. When it is merged, Cloudflare Pages builds and deploys.

## Before you publish: checklist

- [ ] `npm run blog:check` shows no errors.
- [ ] `title` is specific and `description` is 120-160 characters.
- [ ] Every claim is accurate; no invented statistics, quotes or reviews.
- [ ] The tools you link actually exist and are published.
- [ ] Featured image has `imageAlt`.
- [ ] `draft: false` and a real `date` are set.
