---
title: "How to Create a robots.txt File and an XML Sitemap"
description: "What each file does, a minimal safe example of each, and the mistakes that can accidentally hide your site from search engines."
category: SEO Tools
icon: sitemap
tools: [robots-txt-generator, xml-sitemap-generator, meta-tag-generator]
draft: true
# date: YYYY-MM-DD   (add when publishing, together with draft: false)
---

## robots.txt

A robots.txt file at the root of your site tells crawlers which paths they should not fetch. A minimal file that allows everything looks like this: User-agent: *, then Allow: /, then a Sitemap line with the full address of your sitemap.

It is a request, not security: do not use it to hide private pages.

## XML sitemap

A sitemap lists the URLs you want indexed, optionally with last-modified dates. It helps crawlers discover pages, especially on new or large sites. Include only canonical, indexable pages that return a normal 200 response.

## Submit it

After publishing, reference the sitemap in robots.txt and submit it in Google Search Console and Bing Webmaster Tools.

## Costly mistakes

Leaving Disallow: / from a staging site on the live site blocks crawling of everything. Blocking CSS or JavaScript files can stop search engines from rendering your pages. Always test the live file after deploying.
