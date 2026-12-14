import { describe, it, expect } from 'vitest';
import { makeEnv } from '../helpers/cms-env.js';
import { handleSiteSettings, readSettings, writeSettings } from '../../src/cms/settings.js';
import { dropLegacyBrand, applySiteSettings, DEFAULT_BRAND, LEGACY_BRANDS } from '../../src/config/site-settings.js';
import { site } from '../../src/config/site.config.js';

describe('legacy brand names never override the current brand', () => {
  it('the built-in brand is ToolHubs24', () => { expect(DEFAULT_BRAND).toBe('ToolHubs24'); expect(site.name).toBe('ToolHubs24'); expect(LEGACY_BRANDS).toEqual(['AllToolsHub', 'ToolHub']); });
  it('dropLegacyBrand removes only legacy names (case-insensitive) and keeps everything else', () => {
    expect(dropLegacyBrand({ brandName: 'AllToolsHub', tagline: 't' })).toEqual({ tagline: 't' });
    expect(dropLegacyBrand({ brandName: ' alltoolshub ' })).toEqual({});
    expect(dropLegacyBrand({ brandName: 'ToolHub' })).toEqual({});
    expect(dropLegacyBrand({ brandName: 'ToolHubs24' })).toEqual({ brandName: 'ToolHubs24' });
    expect(dropLegacyBrand({ brandName: 'Acme' })).toEqual({ brandName: 'Acme' });
    expect(dropLegacyBrand({})).toEqual({});
  });
  it('applySiteSettings ignores a legacy brand but applies other values and real custom names', () => {
    const s = () => ({ name: 'ToolHubs24', tagline: 'x' });
    expect(applySiteSettings(s(), { brandName: 'AllToolsHub', tagline: 'new' })).toEqual({ name: 'ToolHubs24', tagline: 'new' });
    expect(applySiteSettings(s(), { brandName: 'Acme' }).name).toBe('Acme');
  });
  it('stored D1 settings with AllToolsHub are filtered in the public API and the admin state, and nothing is deleted', async () => {
    const t = await makeEnv();
    await writeSettings(t.env.DB, { brandName: 'AllToolsHub', tagline: 'Keep me' }, 'owner@example.com');
    const pub = await (await handleSiteSettings(new Request('https://toolhub.test/api/site-settings'), t.env)).json();
    expect(pub.settings).toEqual({ tagline: 'Keep me' });
    const r = await readSettings(t.env.DB); expect(r.settings).toEqual({ tagline: 'Keep me' });
    const raw = await t.env.DB.prepare('SELECT value FROM settings WHERE key = ?').bind('site').first(); expect(JSON.parse(raw.value).brandName).toBe('AllToolsHub');
    await writeSettings(t.env.DB, { brandName: 'Acme' }, 'owner@example.com');
    expect((await readSettings(t.env.DB)).settings.brandName).toBe('Acme');
  });
});
