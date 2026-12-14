# Blog guide: adding, editing and publishing articles

> **Update:** the main way to publish is now the admin dashboard (`ADMIN-SETUP.md`, `docs/PUBLISHING-WORKFLOW.md`) and needs no GitHub or Claude Code. The file-based method below still works but is only for developers.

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

**If you already have your own WebP picture** (recommended: 1200 x 630 pixels, under about 100 KB):

1. Name it exactly like the article file, with `.webp`: for `content/blog/how-to-make-a-qr-code.md` the picture is `public/images/blog/how-to-make-a-qr-code.webp`.
2. Add `imageAlt: "Short description of what the picture shows"` to the front matter (required).
3. Optional: `imageCaption: "Text shown under the picture"`.

Any WebP size works. The real width and height are read from the file, so the page does not jump while loading. Pictures that are not 1200 x 630 are cropped to fit on the blog index cards and shown uncropped at the top of the article. For the best link preview on social networks, use 1200 x 630.

**If you have a JPG, PNG or GIF**, convert it: `npm run blog:image -- path/to/picture.jpg your-article-slug`. This crops to 1200 x 630 and saves the WebP in the right place.

Rules checked automatically (the build stops with a clear message if one fails):
- The file must be a real WebP. Renaming a JPG to `.webp` does not work and is reported.
- `imageAlt` must be present.
- The file must be inside `public/images/blog/`. Pictures from other websites cannot be used.

Use only pictures you own or have the right to use. If there is no picture, the article shows a coloured icon card instead. Pictures inside the article text use the same rules: `![Alt text](/images/blog/name.webp "Caption")`.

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
