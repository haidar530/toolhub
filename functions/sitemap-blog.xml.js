import { blogSitemap } from '../src/cms/sitemap.js';
export const onRequestGet = ({ request, env }) => blogSitemap(request, env);
