// Website Settings: brand, logo, favicon, contact email, social links and default SEO values, stored in D1 (table `settings`).
// - GET /api/site-settings is public (the same values appear on every public page) and is read by the build (scripts/build.js) to rebuild all pages with the new brand.
// - /api/admin/settings* is admin-only (Cloudflare Access + ADMIN_EMAILS + CSRF): read, save, and “Publish to all pages” (Cloudflare Pages deploy hook).
import { validateSettings, settingsHash, SETTING_LABELS, DEFAULT_BRAND, dropLegacyBrand } from '../config/site-settings.js';
import { json, errorJson } from './http.js';
import { getSiteData, originOf } from './site-data.js';

const KEY = 'site';
const now = () => new Date().toISOString();
export const DEPLOY_HOOK = /^https:\/\/api\.cloudflare\.com\/client\/v4\/pages\/webhooks\/deploy_hooks\/[A-Za-z0-9-]{8,80}$/;

export async function readSettings(db) {
  const row = await db.prepare('SELECT value, updated_at, updated_by FROM settings WHERE key = ?').bind(KEY).first();
  if (!row) return { settings: {}, updated_at: null, updated_by: null };
  let settings = {}; try { settings = dropLegacyBrand(validateSettings(JSON.parse(row.value)).value); } catch { settings = {}; }
  return { settings, updated_at: row.updated_at, updated_by: row.updated_by };
}
export async function writeSettings(db, settings, actor) {
  await db.prepare('INSERT INTO settings (key, value, updated_at, updated_by) VALUES (?, ?, ?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at, updated_by = excluded.updated_by')
    .bind(KEY, JSON.stringify(settings), now(), String(actor || '').slice(0, 200)).run();
}

/** Public, read-only: the values the build applies to the whole website. */
export async function handleSiteSettings(request, env) {
  if (request.method !== 'GET' && request.method !== 'HEAD') return errorJson(405, 'Method not allowed');
  let out = { settings: {}, hash: settingsHash({}), updated_at: null };
  if (env.DB) { try { const r = await readSettings(env.DB); out = { settings: r.settings, hash: settingsHash(r.settings), updated_at: r.updated_at }; } catch { /* table not created yet: no settings */ } }
  return json(out, 200, { 'Cache-Control': 'public, max-age=30', 'Access-Control-Allow-Origin': '*' });
}

const DEFAULTS_KEYS = ['name', 'tagline', 'description', 'logo', 'favicon', 'defaultOgImage', 'contactEmail'];
/** Admin: current settings plus publishing/domain status. */
export async function settingsState(env, request) {
  const site = await getSiteData(env, request).catch(() => ({}));
  const r = await readSettings(env.DB); const hash = settingsHash(r.settings);
  const runtime = originOf(env, site), built = site.domain || '';
  const warnings = [];
  if (built && runtime !== built) warnings.push(`The website was built for ${built} but the runtime domain variable is ${runtime}. Rebuild after changing SITE_DOMAIN so static pages, canonical URLs and the sitemap use the same domain.`);
  const here = new URL(request.url).origin; if (here !== runtime && !/\.pages\.dev$/.test(new URL(here).hostname)) warnings.push(`You are using ${here}, but the primary domain is ${runtime}. Visitors should be redirected to the primary domain (see DOMAIN-MIGRATION.md).`);
  const needsOg = r.settings.brandName && !r.settings.ogImage && r.settings.brandName !== DEFAULT_BRAND;
  if (needsOg) warnings.push('You changed the brand name but have not set a default social sharing image. The built-in sharing images show the old name.');
  return { settings: r.settings, hash, updated_at: r.updated_at, updated_by: r.updated_by,
    published: { hash: site.settingsHash || '', builtAt: site.builtAt || null, upToDate: (site.settingsHash || settingsHash({})) === hash }, 
    domain: { runtime, built, request: here, variable: env.SITE_URL ? 'SITE_URL' : env.SITE_DOMAIN ? 'SITE_DOMAIN' : '(built-in default)' },
    defaults: Object.fromEntries(DEFAULTS_KEYS.map((k) => [k, site[k] ?? ''])), canPublish: DEPLOY_HOOK.test(String(env.DEPLOY_HOOK_URL || '')), settingsUrl: `${runtime}/api/site-settings`, warnings };
}

/** Handles /settings routes of the admin API. Returns a Response or null. */
export async function handleAdminSettings({ path, method, request, env, actor, deps, readJson, audit }) {
  if (path === '/settings' && method === 'GET') return json(await settingsState(env, request));
  if (path === '/settings' && method === 'PUT') {
    const b = await readJson(request, 20000); if (b.error) return errorJson(400, b.error);
    const r = validateSettings(b.value?.settings ?? b.value);
    if (r.errors.length) return errorJson(422, 'Some settings are not valid', r.errors);
    await writeSettings(env.DB, r.value, actor); await audit(env.DB, actor, 'settings.update', Object.keys(r.value).join(',').slice(0, 150) || '(reset to defaults)');
    return json(await settingsState(env, request));
  }
  if (path === '/settings/publish' && method === 'POST') {
    const hook = String(env.DEPLOY_HOOK_URL || '');
    if (!DEPLOY_HOOK.test(hook)) return errorJson(409, 'Publishing from the dashboard is not set up. Add the DEPLOY_HOOK_URL secret (see WEBSITE-SETTINGS.md), or press “Retry deployment” in the Cloudflare dashboard.');
    const f = deps?.fetch || fetch; let res;
    try { res = await f(hook, { method: 'POST' }); } catch { return errorJson(502, 'Cloudflare could not be reached. Try again in a minute.'); }
    if (!res.ok) return errorJson(502, `Cloudflare refused the deploy hook (HTTP ${res.status}). Check that the hook still exists.`);
    await audit(env.DB, actor, 'settings.publish', 'deploy hook'); return json({ ok: true, message: 'A new build was started. It usually takes 1–3 minutes; reload this page afterwards.' }, 202);
  }
  return null;
}
export { SETTING_LABELS };
