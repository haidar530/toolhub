// Creates content/blog/<slug>.md from a title:  npm run blog:new -- "How to compress a PDF"
import fs from 'node:fs';
import path from 'node:path';
import { slugify } from '../src/blog/markdown.js';
const title = process.argv.slice(2).join(' ').trim();
if (!title) { console.error('Usage: npm run blog:new -- "Article title"'); process.exit(1); }
const slug = slugify(title), file = path.resolve(import.meta.dirname, '../content/blog', slug + '.md');
if (fs.existsSync(file)) { console.error(`${file} already exists`); process.exit(1); }
fs.writeFileSync(file, `---
title: ${JSON.stringify(title)}
description: "Write one or two sentences (about 120-160 characters) that explain what the reader will learn."
category: Utility Tools
tools: []
draft: true
# When you are ready to publish, set draft: false and add the line below:
# date: ${new Date().toISOString().slice(0, 10)}
# Optional: featured image (see BLOG-GUIDE.md), SEO title, keywords
# imageAlt: "Describe the picture for people who cannot see it"
# seoTitle: "Custom <title> if different from the article title"
# keywords: [keyword one, keyword two]
---

Write a short introduction here.

## First section

Text goes here.

## Second section

- A list item
- Another list item
`);
console.log(`Created content/blog/${slug}.md (draft). Edit it, then run: npm run blog:check`);
