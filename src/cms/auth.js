// Authentication.
//  * Admin dashboard, mode 1 (default, free, no card): built-in password + authenticator-app sign-in with server-side sessions (passauth.js, AUTH-SECURITY.md).
//    Active when the AUTH_SECRET and ADMIN_CREDENTIALS secrets exist. In that mode Cloudflare Access tokens are NOT accepted.
//  * Admin dashboard, mode 2 (optional): Cloudflare Access puts a signed JWT in the Cf-Access-Jwt-Assertion header. We verify its signature, issuer,
//    audience and expiry ourselves (server-side) and require the email to be in ADMIN_EMAILS. Without configuration everything is denied.
//  * External API: revocable Bearer tokens (only a SHA-256 hash is stored), with scopes and per-key rate limits.
import * as S from './store.js';
import { sha256Hex } from './service.js';
import { passwordAuthConfigured, sessionFromRequest, csrfValid } from './passauth.js';

const b64uToBytes = (s) => { s = s.replace(/-/g, '+').replace(/_/g, '/'); s += '='.repeat((4 - (s.length % 4)) % 4); const bin = atob(s); return Uint8Array.from(bin, (c) => c.charCodeAt(0)); };
const b64uJson = (s) => JSON.parse(new TextDecoder().decode(b64uToBytes(s)));
const jwksCache = new Map();

async function getJwks(team, fetchFn) {
  const hit = jwksCache.get(team); if (hit && hit.exp > Date.now()) return hit.keys;
  const r = await fetchFn(`https://${team}/cdn-cgi/access/certs`); if (!r.ok) throw new Error('jwks');
  const { keys } = await r.json(); jwksCache.set(team, { keys, exp: Date.now() + 3600e3 }); return keys;
}
export const clearAuthCache = () => jwksCache.clear();

export const adminEmails = (env) => String(env.ADMIN_EMAILS || '').split(/[,\s;]+/).map((e) => e.trim().toLowerCase()).filter(Boolean);
export const adminAuthMode = (env) => (passwordAuthConfigured(env) ? 'password' : accessConfigured(env) ? 'access' : 'none');
export const accessConfigured = (env) => !!(env.ACCESS_TEAM_DOMAIN && env.ACCESS_AUD && adminEmails(env).length);

export async function authenticateAdmin(request, env, { fetchFn = fetch, now = Date.now() } = {}) {
  if (passwordAuthConfigured(env)) return sessionFromRequest(request, env, now);
  if (!accessConfigured(env)) return { ok: false, status: 503, error: 'Admin access is not configured. Open /auth-setup/ and add AUTH_SECRET and ADMIN_CREDENTIALS (see ADMIN-SETUP.md).' };
  const cookie = /(?:^|;\s*)CF_Authorization=([^;]+)/.exec(request.headers.get('Cookie') || '')?.[1];
  const token = request.headers.get('Cf-Access-Jwt-Assertion') || cookie;
  if (!token) return { ok: false, status: 401, error: 'Sign in required' };
  try {
    const parts = token.split('.'); if (parts.length !== 3) throw new Error('format');
    const header = b64uJson(parts[0]); const claims = b64uJson(parts[1]);
    if (header.alg !== 'RS256') throw new Error('alg');
    const team = String(env.ACCESS_TEAM_DOMAIN).replace(/^https?:\/\//, '').replace(/\/+$/, '');
    const jwk = (await getJwks(team, fetchFn)).find((k) => k.kid === header.kid); if (!jwk) { jwksCache.delete(team); throw new Error('kid'); }
    const key = await crypto.subtle.importKey('jwk', jwk, { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['verify']);
    const okSig = await crypto.subtle.verify('RSASSA-PKCS1-v1_5', key, b64uToBytes(parts[2]), new TextEncoder().encode(`${parts[0]}.${parts[1]}`));
    if (!okSig) throw new Error('sig');
    const sec = Math.floor(now / 1000);
    if (typeof claims.exp !== 'number' || claims.exp < sec) throw new Error('exp');
    if (typeof claims.nbf === 'number' && claims.nbf > sec + 60) throw new Error('nbf');
    if (claims.iss !== `https://${team}`) throw new Error('iss');
    const aud = Array.isArray(claims.aud) ? claims.aud : [claims.aud]; if (!aud.includes(env.ACCESS_AUD)) throw new Error('aud');
    const email = String(claims.email || '').toLowerCase(); if (!email || !adminEmails(env).includes(email)) return { ok: false, status: 403, error: 'This account is not an administrator of this site' };
    return { ok: true, email };
  } catch { return { ok: false, status: 401, error: 'Invalid or expired sign-in' }; }
}

/** Blocks cross-site form posts and scripts: state-changing admin requests must be same-origin and carry a custom header. */
export async function csrfCheck(request, auth) {
  const m = request.method.toUpperCase(); if (m === 'GET' || m === 'HEAD' || m === 'OPTIONS') return true;
  const origin = request.headers.get('Origin'); const u = new URL(request.url);
  if (origin) { try { if (new URL(origin).host !== u.host) return false; } catch { return false; } }
  else if (request.headers.get('Sec-Fetch-Site') && !['same-origin', 'none'].includes(request.headers.get('Sec-Fetch-Site'))) return false;
  if (request.headers.get('X-Requested-With') !== 'toolhub-admin') return false;
  return auth?.csrf ? csrfValid(request, auth) : true; // password sign-in: every state-changing request must also carry the session-bound CSRF token
}

export const parseBearer = (request) => { const m = /^Bearer\s+(thk_[A-Za-z0-9]{8}_[A-Za-z0-9]{20,64})$/.exec(request.headers.get('Authorization') || ''); return m ? m[1] : null; };

/** Returns { ok, key:{id,name,scopes[]}} or { ok:false, status, error }. Applies rate limiting per key (or per IP when the token is malformed). */
export async function authenticateApiKey(request, env, { now = Date.now() } = {}) {
  if (!env.DB) return { ok: false, status: 503, error: 'Database not connected' };
  const limit = Number(env.API_RATE_LIMIT_PER_MINUTE) || 60; const token = parseBearer(request);
  const ip = request.headers.get('CF-Connecting-IP') || 'unknown';
  if (!token) {
    const n = await S.hitRateLimit(env.DB, `anon:${ip}`, 60, now); if (n > 20) return { ok: false, status: 429, error: 'Too many requests', retryAfter: 60 };
    return { ok: false, status: 401, error: 'Missing or malformed API key. Send: Authorization: Bearer <key>' };
  }
  const bucket = `key:${token.split('_')[1]}`; const n = await S.hitRateLimit(env.DB, bucket, 60, now);
  if (n > limit) return { ok: false, status: 429, error: 'Rate limit exceeded', retryAfter: 60 };
  const row = await S.findApiKeyByHash(env.DB, await sha256Hex(token));
  if (!row || row.revoked_at) { await S.hitRateLimit(env.DB, `anon:${ip}`, 60, now); return { ok: false, status: 401, error: 'Invalid or revoked API key' }; }
  S.touchApiKey(env.DB, row.id);
  return { ok: true, key: { id: row.id, name: row.name, prefix: row.prefix, scopes: row.scopes.split(',').filter(Boolean) } };
}
