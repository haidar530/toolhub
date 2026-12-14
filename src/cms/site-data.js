// Site data generated at build time (dist/_cms/site.json): page shell with the current header/footer/CSS, tool list, site settings.
let cache = null;
export const clearSiteDataCache = () => { cache = null; };
export async function getSiteData(env, request) {
  if (cache && cache.exp > Date.now()) return cache.v;
  if (!env.ASSETS) throw new Error('ASSETS binding missing');
  const r = await env.ASSETS.fetch(new URL('/_cms/site.json', request.url).toString());
  if (!r.ok) throw new Error('site.json missing');
  const v = await r.json(); cache = { v, exp: Date.now() + 300e3 }; return v;
}
import { safeDomain } from '../config/site-settings.js';
/** The primary origin used for canonical URLs, sitemaps and API links: SITE_URL (or SITE_DOMAIN) runtime variable, else the domain the site was built with. */
export const originOf = (env, site) => safeDomain(env.SITE_URL) || safeDomain(env.SITE_DOMAIN) || safeDomain(site.domain) || String(site.domain || '').replace(/\/+$/, '');
export const absUrl = (origin, p) => (/^https?:\/\//i.test(p) ? p : origin + p);
