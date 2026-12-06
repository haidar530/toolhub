import { describe, it, expect } from 'vitest';
import { parseJson, formatJson, minifyJson, describeJson } from '../../src/engines/developer/json.js';
import { encode, decode } from '../../src/engines/developer/base64.js';
import { uuidv4, generate, isUuid } from '../../src/engines/developer/uuid.js';
import { runRegex, validFlags } from '../../src/engines/developer/regex.js';
import { randomInt, randomNumbers, shuffle, pickNames, parseNames } from '../../src/engines/utility/random.js';
import { generatePassword, entropyBits, poolSize, SETS } from '../../src/engines/utility/password.js';
import { convert, UNITS } from '../../src/engines/utility/units.js';
import { zonedToUtc, offsetMinutes, formatInZone } from '../../src/engines/utility/timezone.js';
import { score } from '../../src/engines/utility/typing.js';
import { createStopwatch, createCountdown, formatClock } from '../../src/engines/utility/clock.js';
import { wifiString } from '../../src/engines/utility/wifi.js';
import { metaTags, keywordDensity, sitemapXml, robotsTxt, snippet } from '../../src/engines/seo/seo.js';
import * as C from '../../src/engines/design/color.js';
import * as B from '../../src/engines/business/business.js';

describe('json', () => {
  it('formats and minifies', () => { expect(formatJson('{"b":1,"a":[1,2]}').text).toBe('{\n  "b": 1,\n  "a": [\n    1,\n    2\n  ]\n}'); expect(formatJson('{"b":1,"a":2}', { sortKeys: true, indent: 4 }).text).toBe('{\n    "a": 2,\n    "b": 1\n}'); expect(formatJson('[1]', { indent: 'tab' }).text).toBe('[\n\t1\n]'); expect(minifyJson('{ "a" : [ 1 , 2 ] }').text).toBe('{"a":[1,2]}'); });
  it('reports error position', () => { const r = parseJson('{\n  "a": 1,\n  "b": }'); expect(r.ok).toBe(false); expect(r.line).toBe(3); expect(r.column).toBeGreaterThan(0); expect(parseJson('').ok).toBe(false); expect(parseJson('{"a":').ok).toBe(false); expect(parseJson("{'a':1}").ok).toBe(false); });
  it('describes', () => { expect(describeJson({ a: { b: [1] } })).toMatchObject({ type: 'object', size: 1, depth: 3 }); });
});
describe('base64', () => {
  it('round-trips unicode', () => { for (const s of ['Hello', 'héllo wörld', '你好 🌍', '', 'a'.repeat(100000)]) if (s) expect(decode(encode(s))).toBe(s); expect(encode('Hello')).toBe('SGVsbG8='); expect(encode('€')).toBe('4oKs'); });
  it('url-safe and padding', () => { const e = encode('??>>', { urlSafe: true, padding: false }); expect(e).toBe('Pz8-Pg'); expect(decode(e)).toBe('??>>'); });
  it('rejects invalid', () => { expect(() => decode('***')).toThrow(/Invalid/); expect(() => decode('')).toThrow(); expect(() => decode('QQ')).not.toThrow(); expect(() => decode('/w==')).toThrow(/UTF-8/); expect(() => decode('A')).toThrow(); });
});
describe('uuid', () => { it('valid v4', () => { const u = generate(50); expect(u.every(isUuid)).toBe(true); expect(new Set(u).size).toBe(50); expect(uuidv4()[14]).toBe('4'); expect(generate(2, { uppercase: true, hyphens: false })[0]).toMatch(/^[0-9A-F]{32}$/); expect(generate(1, { braces: true })[0]).toMatch(/^\{.*\}$/); expect(generate(5000)).toHaveLength(1000); const fake = { getRandomValues: (a) => a.fill(255) }; expect(uuidv4(fake)).toBe('ffffffff-ffff-4fff-bfff-ffffffffffff'); }); });
describe('regex', () => {
  it('matches', () => { const r = runRegex({ pattern: '(\\d+)-(?<w>\\w+)', flags: 'g', text: '12-ab 34-cd' }); expect(r.matches).toHaveLength(2); expect(r.matches[1].groups).toEqual(['34', 'cd']); expect(r.matches[0].named.w).toBe('ab'); });
  it('errors', () => { expect(runRegex({ pattern: '(', flags: '', text: 'x' }).error).toBeTruthy(); expect(runRegex({ pattern: 'a', flags: '', text: 'x'.repeat(200001) }).error).toMatch(/too long/); expect(validFlags('gi')).toBe(true); expect(validFlags('gg')).toBe(false); expect(validFlags('z')).toBe(false); });
  it('empty matches terminate', () => { expect(runRegex({ pattern: 'x*', flags: 'g', text: 'abc' }).matches.length).toBe(4); });
  it('no g flag returns first match only', () => { expect(runRegex({ pattern: 'a', flags: '', text: 'aaa' }).matches).toHaveLength(1); });
});
describe('random', () => {
  it('ints in range and unbiased-ish', () => { const counts = [0, 0, 0]; for (let i = 0; i < 30000; i++) counts[randomInt(0, 2)]++; counts.forEach((c) => expect(c).toBeGreaterThan(9000)); expect(randomInt(5, 5)).toBe(5); expect(() => randomInt(2, 1)).toThrow(); expect(() => randomInt(0.5, 2)).toThrow(); for (let i = 0; i < 200; i++) { const v = randomInt(-3, 3); expect(v >= -3 && v <= 3).toBe(true); } });
  it('unique', () => { const a = randomNumbers({ min: 1, max: 10, count: 10, unique: true, sort: true }); expect(a).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]); expect(() => randomNumbers({ min: 1, max: 3, count: 4, unique: true })).toThrow(); expect(() => randomNumbers({ min: 1, max: 3, count: 0 })).toThrow(); });
  it('shuffle / pick', () => { expect(shuffle([1, 2, 3, 4]).sort()).toEqual([1, 2, 3, 4]); expect(pickNames(['a', 'b', 'c'], 2)).toHaveLength(2); expect(() => pickNames([], 1)).toThrow(); expect(() => pickNames(['a'], 2)).toThrow(); expect(parseNames('a, b\n c\n\n')).toEqual(['a', 'b', 'c']); });
});
describe('password', () => {
  it('meets options', () => { for (let i = 0; i < 200; i++) { const p = generatePassword({ length: 12 }); expect(p).toHaveLength(12); expect(p).toMatch(/[a-z]/); expect(p).toMatch(/[A-Z]/); expect(p).toMatch(/\d/); expect(p).toMatch(/[^A-Za-z0-9]/); } expect(generatePassword({ length: 30, upper: false, symbols: false, digits: false })).toMatch(/^[a-z]{30}$/); });
  it('excludes ambiguous', () => { for (let i = 0; i < 100; i++) expect(generatePassword({ length: 40, excludeAmbiguous: true })).not.toMatch(/[O0oIl1|]/); });
  it('validation', () => { expect(() => generatePassword({ length: 3 })).toThrow(); expect(() => generatePassword({ length: 129 })).toThrow(); expect(() => generatePassword({ lower: false, upper: false, digits: false, symbols: false })).toThrow(); });
  it('is not constant and entropy', () => { expect(new Set(Array.from({ length: 50 }, () => generatePassword())).size).toBe(50); expect(entropyBits(10, 26)).toBeCloseTo(47, 0); expect(poolSize({ lower: true, digits: true })).toBe(36); });
});
describe('units', () => {
  it('conversions', () => { expect(convert('Length', 'Mile', 'Kilometer', 1)).toBeCloseTo(1.609344, 6); expect(convert('Mass', 'Pound', 'Kilogram', 1)).toBeCloseTo(0.45359237, 8); expect(convert('Temperature', 'Celsius', 'Fahrenheit', 100)).toBeCloseTo(212); expect(convert('Temperature', 'Fahrenheit', 'Celsius', -40)).toBeCloseTo(-40); expect(convert('Temperature', 'Kelvin', 'Celsius', 0)).toBeCloseTo(-273.15); expect(convert('Digital storage', 'Gibibyte', 'Mebibyte', 1)).toBe(1024); expect(convert('Volume', 'US gallon', 'Liter', 1)).toBeCloseTo(3.785411784, 6); expect(convert('Speed', 'Kilometer/hour', 'Mile/hour', 100)).toBeCloseTo(62.137, 2); });
  it('errors', () => { expect(() => convert('Temperature', 'Kelvin', 'Celsius', -5)).toThrow(/absolute zero/); expect(() => convert('Length', 'Foo', 'Meter', 1)).toThrow(); expect(() => convert('Length', 'Meter', 'Foot', NaN)).toThrow(); });
  it('round trip every category', () => { for (const [cat, { units }] of Object.entries(UNITS)) { const names = Object.keys(units); for (const a of names) for (const b of names) { const v = convert(cat, a, b, 50); expect(convert(cat, b, a, v)).toBeCloseTo(50, 6); } } });
});
describe('time zones', () => {
  it('summer vs winter offsets', () => { expect(offsetMinutes(Date.UTC(2026, 6, 1, 12), 'America/New_York')).toBe(-240); expect(offsetMinutes(Date.UTC(2026, 0, 1, 12), 'America/New_York')).toBe(-300); expect(offsetMinutes(Date.UTC(2026, 6, 1), 'Asia/Kolkata')).toBe(330); expect(offsetMinutes(Date.UTC(2026, 6, 1), 'UTC')).toBe(0); });
  it('wall time to utc', () => { expect(new Date(zonedToUtc(2026, 7, 1, 12, 0, 'America/New_York').utc).toISOString()).toBe('2026-07-01T16:00:00.000Z'); expect(new Date(zonedToUtc(2026, 1, 1, 12, 0, 'America/New_York').utc).toISOString()).toBe('2026-01-01T17:00:00.000Z'); expect(new Date(zonedToUtc(2026, 6, 1, 5, 30, 'Asia/Kolkata').utc).toISOString()).toBe('2026-06-01T00:00:00.000Z'); });
  it('DST gap and overlap', () => { const gap = zonedToUtc(2026, 3, 8, 2, 30, 'America/New_York'); expect(gap.invalid).toBe(true); const overlap = zonedToUtc(2026, 11, 1, 1, 30, 'America/New_York'); expect(overlap.ambiguous).toBe(true); expect(new Date(overlap.utc).toISOString()).toBe('2026-11-01T05:30:00.000Z'); });
  it('format', () => { expect(formatInZone(Date.UTC(2026, 6, 1, 16), 'Europe/London')).toMatch(/17:00/); });
});
describe('typing/clock/wifi', () => {
  it('wpm', () => { const r = score('hello world', 'hello world', 6); expect(r.netWpm).toBeCloseTo(22, 5); expect(r.accuracy).toBe(100); const w = score('abcde', 'abxde', 60); expect(w.accuracy).toBe(80); expect(w.errors).toBe(1); expect(score('a', '', 10).accuracy).toBe(100); expect(score('a', 'a', 0).netWpm).toBe(0); });
  it('stopwatch without drift', () => { let t = 1000; const sw = createStopwatch(() => t); sw.start(); t += 500; expect(sw.elapsed()).toBe(500); sw.pause(); t += 9999; expect(sw.elapsed()).toBe(500); sw.start(); t += 250; sw.lap(); t += 50; const l = sw.lap(); expect(l.split).toBe(50); expect(sw.elapsed()).toBe(800); sw.reset(); expect(sw.elapsed()).toBe(0); });
  it('countdown', () => { let t = 0; const cd = createCountdown(10000, () => t); cd.start(); t += 4000; expect(cd.remaining()).toBe(6000); t += 99999; expect(cd.remaining()).toBe(0); expect(cd.done()).toBe(true); expect(formatClock(3725000)).toBe('01:02:05'); expect(formatClock(65432, { hundredths: true })).toBe('01:05.43'); expect(formatClock(-5)).toBe('00:00'); });
  it('wifi', () => { expect(wifiString({ ssid: 'Home', password: 'pass1234', security: 'WPA' })).toBe('WIFI:T:WPA;S:Home;P:pass1234;;'); expect(wifiString({ ssid: 'a;b', password: 'p:w"1234', security: 'WPA', hidden: true })).toBe('WIFI:T:WPA;S:a\\;b;P:p\\:w\\"1234;H:true;;'); expect(wifiString({ ssid: 'Open', security: 'nopass' })).toBe('WIFI:T:nopass;S:Open;;'); expect(() => wifiString({ ssid: '', password: 'x' })).toThrow(); expect(() => wifiString({ ssid: 'a', password: 'short', security: 'WPA' })).toThrow(); expect(wifiString({ ssid: 'w', password: 'x', security: 'WEP' })).toContain('T:WEP'); });
});
describe('seo', () => {
  it('meta tags escape and warn', () => { const r = metaTags({ title: 'A "quoted" <title>', description: 'd'.repeat(170), url: 'https://x.com/', og: true, twitter: true, image: 'https://x.com/i.png' }); expect(r.html).toContain('&quot;quoted&quot;'); expect(r.html).not.toContain('<title>A "quoted"'); expect(r.warnings.length).toBe(1); expect(r.html).toContain('og:image'); expect(r.html).toContain('summary_large_image'); expect(() => metaTags({ title: '' })).toThrow(); expect(() => metaTags({ title: 'x', url: 'javascript:alert(1)' })).toThrow(); });
  it('keyword density', () => { const r = keywordDensity('Cats chase mice. Cats chase birds. Dogs nap.', {}); expect(r.rows[0]).toMatchObject({ keyword: 'cats', count: 2 }); expect(r.total).toBe(8); expect(r.rows[0].density).toBeCloseTo(25, 1); expect(keywordDensity('red apple red apple red apple', { n: 2 }).rows[0]).toMatchObject({ keyword: 'red apple', count: 3 }); expect(keywordDensity('', {}).rows).toEqual([]); });
  it('sitemap', () => { const x = sitemapXml(['https://a.com/', 'https://a.com/?a=1&b=2', 'https://a.com/'], { changefreq: 'weekly', priority: '0.8', lastmod: '2026-01-31' }); expect(x).toContain('<loc>https://a.com/?a=1&amp;b=2</loc>'); expect(x.match(/<url>/g)).toHaveLength(2); expect(x).toContain('<priority>0.8</priority>'); expect(() => sitemapXml(['ftp://a'])).toThrow(); expect(() => sitemapXml([])).toThrow(); expect(() => sitemapXml(['https://a.com'], { priority: '2' })).toThrow(); expect(() => sitemapXml(['https://a.com'], { lastmod: 'yesterday' })).toThrow(); });
  it('robots', () => { const r = robotsTxt({ groups: [{ agent: '*', allow: [], disallow: ['/admin/'] }, { agent: 'Googlebot', allow: [], disallow: [] }], sitemaps: ['https://a.com/sitemap.xml'] }); expect(r).toBe('User-agent: *\nDisallow: /admin/\n\nUser-agent: Googlebot\nDisallow:\n\nSitemap: https://a.com/sitemap.xml\n'); expect(() => robotsTxt({ groups: [{ agent: '*', disallow: ['admin'] }] })).toThrow(); expect(() => robotsTxt({ groups: [{ agent: '' }] })).toThrow(); expect(() => robotsTxt({ groups: [{ agent: '*' }], sitemaps: ['/sitemap.xml'] })).toThrow(); });
  it('snippet', () => { const s = snippet({ title: 'T'.repeat(100), url: 'https://example.com/a/b', description: 'x'.repeat(400) }); expect(s.titleCut).toBe(true); expect(s.title.endsWith('…')).toBe(true); expect(s.descCut).toBe(true); expect(s.crumb).toBe('example.com › a › b'); expect(snippet({ title: 'Short', url: '', description: '' }).titleCut).toBe(false); });
});
describe('color', () => {
  it('hex/rgb/hsl', () => { expect(C.parseHex('#2563EB')).toEqual({ r: 37, g: 99, b: 235, a: 1 }); expect(C.parseHex('fff')).toEqual({ r: 255, g: 255, b: 255, a: 1 }); expect(C.parseHex('#00000080').a).toBe(0.5); expect(C.rgbToHex(37, 99, 235)).toBe('#2563EB'); expect(C.rgbToHsl(255, 0, 0)).toEqual({ h: 0, s: 100, l: 50 }); expect(C.hslToRgb(120, 100, 50)).toEqual({ r: 0, g: 255, b: 0 }); expect(C.hexToHsl('#808080').s).toBe(0); });
  it('validation', () => { expect(() => C.parseHex('#12')).toThrow(); expect(() => C.parseHex('zzzzzz')).toThrow(); expect(() => C.rgbToHex(256, 0, 0)).toThrow(); expect(() => C.rgbToHex(-1, 0, 0)).toThrow(); expect(() => C.rgbToHex(1.5, 0, 0)).toThrow(); });
  it('round trip all primaries', () => { for (const hex of ['#FF0000', '#00FF00', '#0000FF', '#123456', '#ABCDEF', '#000000', '#FFFFFF']) { const { h, s, l } = C.hexToHsl(hex); const { r, g, b } = C.hslToRgb(h, s, l); expect(Math.abs(C.rgbToHex(r, g, b) === hex ? 0 : 1)).toBeLessThanOrEqual(1); } });
  it('contrast', () => { expect(C.contrast({ r: 0, g: 0, b: 0 }, { r: 255, g: 255, b: 255 })).toBeCloseTo(21, 5); expect(C.readableText('#FFFFFF')).toBe('#000000'); expect(C.readableText('#000000')).toBe('#FFFFFF'); });
  it('harmony', () => { expect(C.harmony('#FF0000', 'complementary')).toEqual(['#FF0000', '#00FFFF']); expect(C.harmony('#FF0000', 'triadic')).toEqual(['#FF0000', '#00FF00', '#0000FF']); expect(C.harmony('#2563EB', 'monochromatic')).toHaveLength(6); expect(() => C.harmony('#fff', 'x')).toThrow(); });
  it('gradient', () => { expect(C.gradientCss({ type: 'linear', angle: 45, stops: [{ color: '#000', pos: 0 }, { color: '#fff', pos: 100 }] }).value).toBe('linear-gradient(45deg, #000 0%, #fff 100%)'); expect(() => C.gradientCss({ stops: [{ color: '#000', pos: 0 }] })).toThrow(); });
  it('palette extraction', () => { const d = new Uint8ClampedArray(4 * 100); for (let i = 0; i < 100; i++) { const red = i < 70; d.set(red ? [255, 0, 0, 255] : [0, 0, 255, 255], i * 4); } expect(C.extractPalette(d, 3, 1)).toEqual(['#FF0000', '#0000FF']); });
});
describe('business', () => {
  it('invoice totals', () => { const t = B.invoiceTotals({ items: [{ qty: 2, price: 50 }, { qty: 1, price: 19.99 }], discountPct: 10, taxPct: 8, shipping: 5 }); expect(t.subtotal).toBe(119.99); expect(t.discount).toBe(12); expect(t.taxable).toBe(107.99); expect(t.tax).toBe(8.64); expect(t.total).toBe(121.63); expect(() => B.invoiceTotals({ items: [] })).toThrow(); expect(() => B.invoiceTotals({ items: [{ qty: -1, price: 1 }] })).toThrow(); expect(B.invoiceTotals({ items: [{ qty: 1, price: 10 }], discountFixed: 50 }).total).toBe(0); });
  it('margins', () => { const m = B.margins({ cost: 60, price: 100 }); expect(m.profit).toBe(40); expect(m.marginPct).toBe(40); expect(m.markupPct).toBeCloseTo(66.667, 2); expect(B.priceForMargin(60, 40)).toBeCloseTo(100); expect(B.priceForMarkup(60, 50)).toBe(90); expect(() => B.margins({ cost: 1, price: 0 })).toThrow(); expect(() => B.priceForMargin(1, 100)).toThrow(); expect(B.margins({ cost: 0, price: 5 }).markupPct).toBeNull(); });
  it('ad revenue', () => { const r = B.adRevenue({ pageviews: 10000, mode: 'rpm', rpm: 2.5 }); expect(r.daily).toBe(25); expect(r.monthly).toBe(750); const c = B.adRevenue({ pageviews: 1000, mode: 'cpc', ctrPct: 2, cpc: 0.5 }); expect(c.clicks).toBe(20); expect(c.daily).toBe(10); expect(() => B.adRevenue({ pageviews: -1 })).toThrow(); expect(() => B.adRevenue({ pageviews: 1, mode: 'cpc', ctrPct: 101, cpc: 1 })).toThrow(); });
  it('utm', () => { expect(B.utmUrl({ url: 'https://a.com/p?x=1', source: 'news letter', medium: 'email', campaign: 'spring sale' })).toBe('https://a.com/p?x=1&utm_source=news+letter&utm_medium=email&utm_campaign=spring+sale'); expect(B.utmUrl({ url: 'https://a.com', source: 's', medium: 'm', campaign: 'c', term: 'a&b' })).toContain('utm_term=a%26b'); expect(() => B.utmUrl({ url: 'nope', source: 's', medium: 'm', campaign: 'c' })).toThrow(); expect(() => B.utmUrl({ url: 'https://a.com', source: '', medium: 'm', campaign: 'c' })).toThrow(); expect(() => B.utmUrl({ url: 'javascript:alert(1)', source: 's', medium: 'm', campaign: 'c' })).toThrow(); });
});
import { buildDocumentPdf, winAnsi, hasUnsupported } from '../../src/engines/pdf-processing/docgen.js';
import { PDFDocument } from 'pdf-lib';
describe('docgen', () => {
  it('creates a valid multi-line invoice PDF', async () => {
    const items = Array.from({ length: 40 }, (_, i) => ({ desc: `Item ${i + 1} – with “quotes”`, qty: 2, price: 10 }));
    const { bytes, totals } = await buildDocumentPdf({ kind: 'invoice', number: 'INV-1', date: '2026-12-06', from: { name: 'Acme', address: '1 Road\nTown' }, to: { name: 'Client' }, items, taxPct: 10, currency: 'USD' });
    expect(new TextDecoder().decode(bytes.slice(0, 5))).toBe('%PDF-'); const d = await PDFDocument.load(bytes); expect(d.getPageCount()).toBeGreaterThan(1); expect(totals.total).toBe(880);
  });
  it('sanitizes characters outside WinAnsi', () => { expect(winAnsi('Hi “x” – 你')).toBe('Hi "x" - ?'); expect(hasUnsupported('你好')).toBe(true); expect(hasUnsupported('café €')).toBe(false); });
  it('rejects empty items', async () => { await expect(buildDocumentPdf({ kind: 'invoice', items: [], currency: 'USD' })).rejects.toThrow(); });
});
