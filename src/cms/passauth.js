// Built-in administrator sign-in: password + authenticator-app code (TOTP) or a single-use recovery code. No paid service, works on any domain.
//  Secrets live only in two Cloudflare secrets (AUTH_SECRET, ADMIN_CREDENTIALS) generated in the browser by /auth-setup/; D1 stores sessions (hashed), used
//  TOTP steps (replay protection), used recovery codes and rate-limit counters. Documented in AUTH-SECURITY.md.
import * as K from './authcrypto.js';
import * as S from './store.js';
import { json, errorJson, readJson } from './http.js';
import { ensureSchema } from './schema.js';

export const SESSION_TTL = 8 * 3600e3, IDLE_TTL = 2 * 3600e3, MAX_SESSIONS = 5;
export const LIMITS = { perIp: 8, perIpWindow: 900, global: 40, globalWindow: 900, perIpDay: 60 };
const GENERIC = 'Sign-in failed. Check the e-mail, password and code, then try again.';

/** Parsed and validated credentials, or null when sign-in is not configured (then everything stays locked). */
export function credentials(env) {
  const secret = String(env.AUTH_SECRET || ''); if (secret.length < 32 || !env.ADMIN_CREDENTIALS) return null;
  try {
    const c = typeof env.ADMIN_CREDENTIALS === 'string' ? JSON.parse(env.ADMIN_CREDENTIALS) : env.ADMIN_CREDENTIALS;
    if (c?.v !== 1 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(c.email) || !/^pbkdf2-sha256\$/.test(c.pw) || !/^[A-Z2-7]{32}$/.test(c.totp) || !Array.isArray(c.rec)) return null;
    return { secret, email: c.email.toLowerCase(), pw: c.pw, totp: c.totp, rec: c.rec.filter((h) => /^[0-9a-f]{64}$/.test(h)) };
  } catch { return null; }
}
export const passwordAuthConfigured = (env) => !!credentials(env);

const isSecure = (request) => new URL(request.url).protocol === 'https:';
export const cookieName = (request) => (isSecure(request) ? '__Host-toolhub_admin' : 'toolhub_admin');
const readCookie = (request, name) => { for (const part of (request.headers.get('Cookie') || '').split(/;\s*/)) { const i = part.indexOf('='); if (i > 0 && part.slice(0, i) === name) return part.slice(i + 1); } return null; };
export const setCookie = (request, value, maxAge) => `${cookieName(request)}=${value}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${maxAge}${isSecure(request) ? '; Secure' : ''}`;
const clientIp = (request) => request.headers.get('CF-Connecting-IP') || request.headers.get('X-Forwarded-For')?.split(',')[0].trim() || 'unknown';

async function createSession(db, env, c, request, now) {
  const id = K.randomToken(32); const idHash = await K.sha256Hex(id);
  await db.prepare('INSERT INTO auth_sessions (id_hash, email, created_at, last_seen, expires_at) VALUES (?, ?, ?, ?, ?)').bind(idHash, c.email, now, now, now + SESSION_TTL).run();
  // keep at most MAX_SESSIONS: drop the oldest ones, and anything already expired
  await db.prepare('DELETE FROM auth_sessions WHERE expires_at < ? OR (email = ? AND id_hash NOT IN (SELECT id_hash FROM auth_sessions WHERE email = ? ORDER BY created_at DESC LIMIT ?))').bind(now, c.email, c.email, MAX_SESSIONS).run();
  return { id, token: `${id}.${await K.sign(c.secret, 'session', id)}`, idHash };
}
const csrfFor = (c, idHash) => K.sign(c.secret, 'csrf', idHash);

/** Validates the session cookie. Returns { ok:true, email, csrf, idHash, expiresAt } or { ok:false, status, error }. */
export async function sessionFromRequest(request, env, now = Date.now()) {
  const c = credentials(env); if (!c) return { ok: false, status: 503, error: 'Admin sign-in is not configured. Open /auth-setup/ and follow ADMIN-SETUP.md.' };
  if (!env.DB) return { ok: false, status: 503, error: 'The database is not connected yet.' };
  const raw = readCookie(request, cookieName(request)); if (!raw) return { ok: false, status: 401, error: 'Sign in required' };
  const [id, mac] = raw.split('.'); if (!id || !mac || id.length > 64 || !K.safeEqual(await K.sign(c.secret, 'session', id), mac)) return { ok: false, status: 401, error: 'Invalid or expired sign-in' };
  const idHash = await K.sha256Hex(id);
  let row; try { row = await env.DB.prepare('SELECT email, last_seen, expires_at FROM auth_sessions WHERE id_hash = ?').bind(idHash).first(); } catch { return { ok: false, status: 503, error: 'The database tables do not exist yet. Open Settings and press “Set up database”.' }; }
  if (!row || row.expires_at < now || row.last_seen + IDLE_TTL < now || row.email !== c.email) { if (row) await env.DB.prepare('DELETE FROM auth_sessions WHERE id_hash = ?').bind(idHash).run(); return { ok: false, status: 401, error: 'Your session has expired. Sign in again.' }; }
  if (now - row.last_seen > 300e3) await env.DB.prepare('UPDATE auth_sessions SET last_seen = ? WHERE id_hash = ?').bind(now, idHash).run();
  return { ok: true, email: row.email, csrf: await csrfFor(c, idHash), idHash, expiresAt: row.expires_at };
}

async function ipKey(c, request) { return (await K.hmacHex(c.secret, 'ip:' + clientIp(request))).slice(0, 24); }

/** POST /api/auth/login { email, password, code | recovery } */
export async function login(request, env, now = Date.now()) {
  const c = credentials(env); if (!c) return errorJson(503, 'Admin sign-in is not configured. Open /auth-setup/ and follow ADMIN-SETUP.md.');
  if (!env.DB) return errorJson(503, 'The database is not connected yet.');
  const ip = await ipKey(c, request);
  const counters = async () => ({ a: await S.hitRateLimit(env.DB, `login-ip:${ip}`, LIMITS.perIpWindow, now), g: await S.hitRateLimit(env.DB, 'login-all', LIMITS.globalWindow, now), d: await S.hitRateLimit(env.DB, `login-day:${ip}`, 86400, now) });
  let n;
  try { try { n = await counters(); } catch (e) { if (!/no such table/i.test(String(e?.message))) throw e; await ensureSchema(env.DB); n = await counters(); } } // first sign-in on an empty database creates the (empty, idempotent) tables
  catch { return errorJson(503, 'The database could not be used. Check the D1 binding (ADMIN-SETUP.md).'); }
  if (n.a > LIMITS.perIp || n.g > LIMITS.global || n.d > LIMITS.perIpDay) return errorJson(429, 'Too many sign-in attempts. Wait 15 minutes and try again.', undefined, { 'Retry-After': String(LIMITS.perIpWindow) });
  const b = await readJson(request, 5000); if (b.error) return errorJson(400, b.error);
  const email = String(b.value?.email || '').trim().toLowerCase(), password = String(b.value?.password ?? ''), code = String(b.value?.code || ''), recovery = String(b.value?.recovery || '');
  if (password.length > 256 || email.length > 200) return errorJson(401, GENERIC);
  // Always do the same work whether or not the e-mail is right; never say which factor failed.
  const emailOk = K.safeEqual(email, c.email), pwOk = emailOk ? await K.passwordVerify(password, c.secret, c.pw) : (await K.dummyPasswordWork(password, c.secret), false);
  let step = null, recHash = null;
  if (recovery.trim()) { const h = await K.recoveryHash(c.secret, recovery); if (c.rec.some((x) => K.safeEqual(x, h))) recHash = h; }
  else step = await K.totpMatch(c.totp, code, now);
  if (!(emailOk && pwOk && (step !== null || recHash))) { await S.audit(env.DB, 'anonymous', 'auth.login_failed', `ip:${ip.slice(0, 8)}`).catch(() => {}); return errorJson(401, GENERIC); }
  // Replay protection: a TOTP step (or recovery code) can be used exactly once; a captured request or code is useless afterwards.
  if (step !== null) {
    const last = await env.DB.prepare('SELECT MAX(step) AS m FROM auth_totp_used').first();
    const ins = last?.m != null && step <= last.m ? { meta: { changes: 0 } } : await env.DB.prepare('INSERT OR IGNORE INTO auth_totp_used (step, used_at) VALUES (?, ?)').bind(step, now).run();
    if (!ins.meta?.changes) { await S.audit(env.DB, c.email, 'auth.replay_blocked', 'totp').catch(() => {}); return errorJson(401, GENERIC + ' (Each code works once: wait for the next code.)'); }
    await env.DB.prepare('DELETE FROM auth_totp_used WHERE step < ?').bind(step - 2880).run().catch(() => {});
  } else {
    const ins = await env.DB.prepare('INSERT OR IGNORE INTO auth_recovery_used (hash, used_at) VALUES (?, ?)').bind(recHash, now).run();
    if (!ins.meta?.changes) { await S.audit(env.DB, c.email, 'auth.replay_blocked', 'recovery').catch(() => {}); return errorJson(401, GENERIC); }
    await S.audit(env.DB, c.email, 'auth.recovery_code_used', '').catch(() => {});
  }
  const s = await createSession(env.DB, env, c, request, now); await S.audit(env.DB, c.email, 'auth.login', step !== null ? 'authenticator' : 'recovery code');
  return json({ ok: true, email: c.email, csrf: await csrfFor(c, s.idHash), expiresAt: now + SESSION_TTL, usedRecoveryCode: step === null, recoveryRemaining: await recoveryRemaining(env.DB, c) }, 200, { 'Set-Cookie': setCookie(request, s.token, SESSION_TTL / 1000) });
}
export async function recoveryRemaining(db, c) { let used = 0; for (const h of c.rec) if (await db.prepare('SELECT 1 FROM auth_recovery_used WHERE hash = ?').bind(h).first()) used++; return c.rec.length - used; }

export async function logout(request, env, { everywhere = false } = {}) {
  const s = await sessionFromRequest(request, env);
  if (s.ok) { if (everywhere) await env.DB.prepare('DELETE FROM auth_sessions WHERE email = ?').bind(s.email).run(); else await env.DB.prepare('DELETE FROM auth_sessions WHERE id_hash = ?').bind(s.idHash).run(); await S.audit(env.DB, s.email, everywhere ? 'auth.logout_all' : 'auth.logout').catch(() => {}); }
  return json({ ok: true }, 200, { 'Set-Cookie': setCookie(request, '', 0) });
}

/** Same-origin check for the unauthenticated login request (cookies are SameSite=Strict, this stops cross-site form/script posts). */
export function sameOriginPost(request) {
  const u = new URL(request.url), o = request.headers.get('Origin');
  if (o) { try { if (new URL(o).host !== u.host) return false; } catch { return false; } } else if (request.headers.get('Sec-Fetch-Site') && !['same-origin', 'none'].includes(request.headers.get('Sec-Fetch-Site'))) return false;
  return request.headers.get('X-Requested-With') === 'toolhub-admin';
}
export const csrfValid = async (request, auth) => !!auth.csrf && K.safeEqual(request.headers.get('X-CSRF-Token') || '', auth.csrf);

/** /api/auth/* */
export async function handleAuth(request, env, deps = {}) {
  const url = new URL(request.url), path = url.pathname.replace(/^\/api\/auth/, '') || '/', method = request.method.toUpperCase(), now = deps.now ?? Date.now();
  if (path === '/status' && method === 'GET') return json({ configured: passwordAuthConfigured(env), database: !!env.DB });
  if (path === '/session' && method === 'GET') { const s = await sessionFromRequest(request, env, now); return s.ok ? json({ authenticated: true, email: s.email, csrf: s.csrf, expiresAt: s.expiresAt, mode: 'password' }) : json({ authenticated: false, configured: passwordAuthConfigured(env) }); }
  if (method !== 'POST') return errorJson(405, 'Method not allowed');
  if (!sameOriginPost(request)) return errorJson(403, 'Cross-site request blocked');
  if (path === '/login') return login(request, env, now);
  if (path === '/logout' || path === '/logout-all') { const s = await sessionFromRequest(request, env, now); if (s.ok && !(await csrfValid(request, s))) return errorJson(403, 'Cross-site request blocked'); return logout(request, env, { everywhere: path === '/logout-all' }); }
  return errorJson(404, 'Not found');
}
