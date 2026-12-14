# Publishing articles without Claude Code or GitHub

After the one-time setup in `ADMIN-SETUP.md`, **routine blog work happens only in the browser at `/admin/`**. No code change, no GitHub commit, no rebuild and no Claude Code subscription are needed to write, edit, schedule, publish, unpublish or take backups. Articles live in the D1 database and are rendered on request.

## Write and publish (manual, copy and paste)
1. Open `https://<your-site>/admin/` and sign in (email + one-time PIN from Cloudflare Access).
2. **New article.** Type the title; the address (slug) is suggested automatically and can be edited.
3. Write in the editor, or paste text. Paste is plain text (formatting is dropped on purpose); use the toolbar for headings, lists, links, quotes, code and images. Or choose **Import** and paste Markdown/HTML (scripts, styles, iframes, forms and event handlers are stripped).
4. Images: **Media → Upload** (JPEG, PNG, WebP, GIF, AVIF; SVG is rejected). Insert them in the text or set the **featured image** and always fill the **alt text**.
5. **SEO panel:** SEO title (about 50-60 characters), meta description (about 120-160), focus keyword, canonical (leave empty unless needed), index/noindex, Open Graph overrides, and the SERP/social previews. Add 2-4 **related tools** so the article links to your tools. The checklist shows what is missing.
6. Pick author and category, add tags.
7. **Save draft** any time. **Preview** shows the real page (admins only, noindex).
8. **Publish** now, or choose a future date and press **Schedule**. The page goes live within about a minute (edge cache); `/sitemap-blog.xml` follows within about 5 minutes.
9. **Unpublish** returns it to draft and removes it from the site and sitemap.
10. After the first publish, submit/refresh the sitemap in Google Search Console (only needed once; Google re-reads it by itself).

## Moving text from a writing or SEO tool (manual)
Copy the finished article as Markdown or HTML, use **Import** (front matter lines `title`, `description`, `keyword`, `tags`, `category`, `slug` are understood), review, add the featured image and alt text, check the SEO checklist, then publish. Imports always become drafts.

## Existing file-based drafts
The 15 drafts in `content/blog/*.md` are **not** in the database and stay unpublished. To use one: open the file on GitHub (web), copy its text, paste it into **Import**, edit, publish. They were written as drafts and must be reviewed before publishing; do not publish text you have not read.

## Backups and recovery (browser only)
* **Settings & backup → Download full backup (JSON).** Do it monthly and before big changes. It contains articles, SEO data, authors, categories, tags and redirects, **not the image files** (see `ADMIN-SETUP.md`; keep your original images or copy the R2 bucket separately).
* **Restore:** Settings & backup → *Restore from a backup* → pick the file → read the **preview** (new / identical / different / blocked, missing image files) → choose *only add what is missing* (default) or *replace existing* (needs a confirmation tick) → **Restore now**. A safety backup of the current content is stored automatically first and can be downloaded from the same page; invalid files are rejected without changing anything; duplicate addresses are never created.
* **Individual articles:** each article can be exported as Markdown/HTML and re-imported with **Import**.
* **Disasters:** Cloudflare D1 **Time Travel** (D1 → database → Time Travel) restores the whole database to any minute within 30 days.
* Admins only: backup and restore need the same Cloudflare Access sign-in as the rest of the dashboard; API keys cannot use them.

## What still needs code changes (and so a developer or Claude Code)
Changing the site design or navigation, adding tools, changing the CMS itself, adding the AdSense ID, or rebranding. Those need a pull request and a redeploy; writing and publishing does not.
