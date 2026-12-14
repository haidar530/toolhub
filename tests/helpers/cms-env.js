// Test doubles for Cloudflare bindings: D1 (real SQL via node:sqlite), R2 (in-memory), ASSETS, and a fake Cloudflare Access issuer.
import { DatabaseSync } from 'node:sqlite';
import crypto from 'node:crypto';
import { ensureSchema } from '../../src/cms/schema.js';
import { clearSiteDataCache } from '../../src/cms/site-data.js';
import { clearAuthCache } from '../../src/cms/auth.js';

const norm = (v) => (v === undefined ? null : typeof v === 'boolean' ? (v ? 1 : 0) : v);
export function makeD1() {
  const db = new DatabaseSync(':memory:');
  const stmt = (sql, args = []) => ({
    bind: (...a) => stmt(sql, a),
    first: async () => db.prepare(sql).get(...args.map(norm)) ?? null,
    all: async () => ({ results: db.prepare(sql).all(...args.map(norm)) }),
    run: async () => { const r = db.prepare(sql).run(...args.map(norm)); return { meta: { last_row_id: Number(r.lastInsertRowid), changes: r.changes } }; },
  });
  return {
    prepare: (sql) => stmt(sql),
    batch: async (list) => { db.exec('BEGIN'); try { const out = []; for (const s of list) out.push(await s.run()); db.exec('COMMIT'); return out; } catch (e) { db.exec('ROLLBACK'); throw e; } },
    raw: db,
  };
}
export function makeR2() {
  const m = new Map();
  return { objects: m, put: async (k, body, o) => { m.set(k, { body: new Uint8Array(body), meta: o }); }, get: async (k) => (m.has(k) ? { body: m.get(k).body, httpMetadata: m.get(k).meta?.httpMetadata } : null), delete: async (k) => { m.delete(k); } };
}
export const STUB_SHELL = '<!doctype html><html><head><meta charset="utf-8"><title>@@TITLE@@</title><meta name="description" content="@@DESC@@"><link rel="canonical" href="@@CANON@@"><meta name="robots" content="@@ROBOTS@@"><meta property="og:type" content="@@OGTYPE@@"><meta property="og:title" content="@@OGTITLE@@"><meta property="og:description" content="@@OGDESC@@"><meta property="og:image" content="@@IMAGE@@"><meta name="twitter:image:alt" content="@@ALT@@">@@EXTRA@@</head><body><header><a href="/blog/" aria-current="page">Blog</a></header><main>@@BODY@@</main></body></html>';
export const SITE = { name: 'ToolHub', domain: 'https://toolhub.test', logo: '/images/logo.svg', defaultOgImage: '/images/og/default.png', titleTemplate: '%s | ToolHub', toolCount: 2, shell: STUB_SHELL, responseHeaders: { 'Content-Security-Policy': "default-src 'self'", 'X-Frame-Options': 'DENY' },
  tools: [{ slug: 'image-compressor', name: 'Image Compressor', url: '/image-tools/image-compressor/', category: 'image', description: 'Shrink images.', iconSvg: '<svg class="icon"><path d="M1 1"/></svg>' }, { slug: 'word-counter', name: 'Word Counter', url: '/text-tools/word-counter/', category: 'text', description: 'Count words.' }] };

export async function makeAccess() {
  const { publicKey, privateKey } = await crypto.webcrypto.subtle.generateKey({ name: 'RSASSA-PKCS1-v1_5', modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: 'SHA-256' }, true, ['sign', 'verify']);
  const jwk = { ...(await crypto.webcrypto.subtle.exportKey('jwk', publicKey)), kid: 'k1', alg: 'RS256', use: 'sig' };
  const b64 = (o) => Buffer.from(typeof o === 'string' ? o : JSON.stringify(o)).toString('base64url');
  const TEAM = 'team.cloudflareaccess.com', AUD = 'aud-123';
  const sign = async (claims = {}, { kid = 'k1', key = privateKey } = {}) => {
    const body = { iss: `https://${TEAM}`, aud: [AUD], email: 'owner@example.com', exp: Math.floor(Date.now() / 1000) + 600, iat: Math.floor(Date.now() / 1000), ...claims };
    const head = b64({ alg: 'RS256', kid, typ: 'JWT' }); const data = `${head}.${b64(body)}`;
    return `${data}.${Buffer.from(await crypto.webcrypto.subtle.sign('RSASSA-PKCS1-v1_5', key, new TextEncoder().encode(data))).toString('base64url')}`;
  };
  const fetchFn = async (url) => (String(url).startsWith(`https://${TEAM}/cdn-cgi/access/certs`) ? new Response(JSON.stringify({ keys: [jwk] })) : new Response('no', { status: 404 }));
  const other = (await crypto.webcrypto.subtle.generateKey({ name: 'RSASSA-PKCS1-v1_5', modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: 'SHA-256' }, true, ['sign', 'verify'])).privateKey;
  return { sign, fetchFn, TEAM, AUD, otherKey: other };
}

export async function makeEnv({ schema = true, vars = {}, access: shared } = {}) {
  clearSiteDataCache(); clearAuthCache();
  const access = shared || await makeAccess(); // a shared issuer lets two environments trust one Access team
  const DB = makeD1(); const MEDIA = makeR2();
  if (schema) await ensureSchema(DB);
  const ASSETS = { fetch: async (req) => { const u = new URL(typeof req === 'string' ? req : req.url); return u.pathname === '/_cms/site.json' ? new Response(JSON.stringify(SITE)) : new Response('Not found', { status: 404 }); } };
  const env = { DB, MEDIA, ASSETS, ACCESS_TEAM_DOMAIN: access.TEAM, ACCESS_AUD: access.AUD, ADMIN_EMAILS: 'owner@example.com', ...vars };
  const call = async (handler, method, path, { body, token, headers = {}, raw, form } = {}) => {
    const h = new Headers(headers);
    if (token) h.set('Cf-Access-Jwt-Assertion', token);
    if (body !== undefined && !form) h.set('Content-Type', 'application/json');
    const req = new Request('https://toolhub.test' + path, { method, headers: h, body: form ? form : body !== undefined ? (raw ? body : JSON.stringify(body)) : undefined });
    return handler(req, env, { fetchFn: access.fetchFn });
  };
  return { env, access, call };
}
// 1x1 PNG
export const PNG = Uint8Array.from(Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==', 'base64'));
