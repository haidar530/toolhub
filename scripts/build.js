// Production build entry point. 1) loads the dashboard "Website Settings" (brand, logo, SEO defaults…) from SETTINGS_URL or SETTINGS_FILE when configured,
// 2) runs the real build (scripts/build-site.js) with those settings applied to every page. Usage: node scripts/build.js
// Variables (all optional): SITE_DOMAIN, SITE_NAME, SITE_TAGLINE, SITE_DESCRIPTION, CONTACT_EMAIL, SETTINGS_URL, SETTINGS_FILE, SETTINGS_OPTIONAL=1. See WEBSITE-SETTINGS.md.
import fs from 'node:fs';
import { spawnSync } from 'node:child_process';
import { validateSettings, settingsHash } from '../src/config/site-settings.js';

const env = { ...process.env };
async function fetchSettings(url) {
  let last;
  for (let i = 1; i <= 3; i++) {
    try {
      const ctl = new AbortController(), timer = setTimeout(() => ctl.abort(), 15000);
      const r = await fetch(url, { headers: { Accept: 'application/json' }, signal: ctl.signal }); clearTimeout(timer);
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      const j = await r.json(); if (!j || typeof j !== 'object' || typeof j.settings !== 'object') throw new Error('unexpected response (no "settings" object)');
      return j.settings;
    } catch (e) { last = e; await new Promise((res) => setTimeout(res, 1500 * i)); }
  }
  throw last;
}
let raw = null, source = '';
try {
  if (env.SETTINGS_FILE) { raw = JSON.parse(fs.readFileSync(env.SETTINGS_FILE, 'utf8')); raw = raw.settings || raw; source = env.SETTINGS_FILE; }
  else if (env.SETTINGS_URL) { const u = new URL(env.SETTINGS_URL); if (u.protocol !== 'https:' && u.hostname !== 'localhost' && u.hostname !== '127.0.0.1') throw new Error('SETTINGS_URL must be https'); raw = await fetchSettings(u.toString()); source = env.SETTINGS_URL; }
} catch (e) {
  if (env.SETTINGS_OPTIONAL === '1') console.warn(`WARNING: dashboard settings could not be loaded (${e.message}); building with the built-in defaults because SETTINGS_OPTIONAL=1.`);
  else { console.error(`ERROR: dashboard settings could not be loaded from ${env.SETTINGS_FILE || env.SETTINGS_URL}: ${e.message}\nThe build was stopped on purpose so a temporary outage cannot publish the site with the wrong brand. Cloudflare keeps the previous deployment live. Fix SETTINGS_URL, or set SETTINGS_OPTIONAL=1 to build with defaults.`); process.exit(1); }
}
if (raw) {
  const r = validateSettings(raw);
  if (r.errors.length) { console.error('ERROR: invalid dashboard settings: ' + r.errors.map((e) => e.message).join('; ')); process.exit(1); }
  env.SITE_SETTINGS_JSON = JSON.stringify(r.value); env.SITE_SETTINGS_HASH = settingsHash(r.value);
  console.log(`Applying dashboard settings from ${source}: ${Object.keys(r.value).join(', ') || '(none set)'}`);
}
const res = spawnSync(process.execPath, [new URL('./build-site.js', import.meta.url).pathname], { env, stdio: 'inherit' });
process.exit(res.status ?? 1);
