// Articles are Markdown files in content/blog/ (see BLOG-GUIDE.md). Nothing here needs editing to publish an article.
import { loadArticles } from '../blog/loader.js';
export const articles = loadArticles();
