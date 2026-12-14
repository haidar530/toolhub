import { describe, it, expect } from 'vitest';
import * as K from '../../src/cms/authcrypto.js';
import { makePasswordEnv, EMAIL, PASSWORD } from '../helpers/auth-env.js';
import { handlePublicApi } from '../../src/cms/publicApi.js';
import { adminGate } from '../../src/cms/adminApi.js';
import { credentials, LIMITS, SESSION_TTL, IDLE_TTL } from '../../src/cms/passauth.js';
import { makeEnv } from '../helpers/cms-env.js';

describe('authcrypto', () => {
  const seed = K.base32Encode(new TextEncoder().encode('12345678901234567890'));
  it('matches the RFC 6238 SHA-1 test vectors', async () => {
    expect(await K.totpCode(seed, Math.floor(59 / 30))).toBe('287082'); expect(await K.totpCode(seed, Math.floor(1111111109 / 30))).toBe('081804'); expect(await K.totpCode(seed, Math.floor(1234567890 / 30))).toBe('005924'); expect(await K.totpCode(seed, Math.floor(20000000000 / 30))).toBe('353130');
  });
  it('hashes passwords with PBKDF2 and a pepper, verifies, and rejects wrong secrets/passwords', async () => {
    const rec = await K.passwordHash('pw-one-two-three', 'S'.repeat(40)); expect(rec).toMatch(/^pbkdf2-sha256\$100000\$/);
    expect(await K.passwordVerify('pw-one-two-three', 'S'.repeat(40), rec)).toBe(true); expect(await K.passwordVerify('pw-one-two-four', 'S'.repeat(40), rec)).toBe(false); expect(await K.passwordVerify('pw-one-two-three', 'T'.repeat(40), rec)).toBe(false);
    expect(await K.passwordHash('pw-one-two-three', 'S'.repeat(40))).not.toBe(rec); // random salt
  });
  it('accepts only the current ±1 steps and rejects malformed codes', async () => {
    const now = 1_700_000_000_000, step = K.totpStep(now);
    expect(await K.totpMatch(seed, await K.totpCode(seed, step), now)).toBe(step); expect(await K.totpMatch(seed, await K.totpCode(seed, step - 1), now)).toBe(step - 1);
    expect(await K.totpMatch(seed, await K.totpCode(seed, step + 2), now)).toBeNull(); expect(await K.totpMatch(seed, 'abcdef', now)).toBeNull(); expect(await K.totpMatch(seed, '', now)).toBeNull();
  });
  it('generates 10 unique recovery codes and keeps secrets out of the credential bundle', async () => {
    const b = await K.buildCredentials({ email: 'A@B.co', password: 'a-very-long-password' });
    expect(b.recoveryCodes.length).toBe(10); expect(new Set(b.recoveryCodes).size).toBe(10); expect(b.AUTH_SECRET.length).toBeGreaterThanOrEqual(32);
    expect(b.ADMIN_CREDENTIALS).not.toContain('a-very-long-password'); for (const c of b.recoveryCodes) expect(b.ADMIN_CREDENTIALS).not.toContain(c); expect(JSON.parse(b.ADMIN_CREDENTIALS).email).toBe('a@b.co');
  });
});

describe('password + authenticator sign-in', () => {
  it('is locked (503) until configured, and malformed credentials also fail closed', async () => {
    const t = await makeEnv({ vars: { AUTH_SECRET: undefined } });
    expect((await handlePublicApi(new Request('https://toolhub.test/api/v1/articles'), t.env)).status).toBe(401);
    expect(credentials({ AUTH_SECRET: 'x'.repeat(40), ADMIN_CREDENTIALS: '{bad' })).toBeNull(); expect(credentials({ AUTH_SECRET: 'short', ADMIN_CREDENTIALS: '{}' })).toBeNull();
  });
  it('signs in with password + code, sets a hardened cookie, and serves admin APIs', async () => {
    const t = await makePasswordEnv(); const s = await t.signIn(); expect(s.res.status).toBe(200);
    const sc = s.res.headers.get('Set-Cookie'); expect(sc).toMatch(/^__Host-toolhub_admin=/); expect(sc).toMatch(/HttpOnly/); expect(sc).toMatch(/Secure/); expect(sc).toMatch(/SameSite=Strict/); expect(sc).toMatch(/Path=\//); expect(sc).not.toMatch(/Domain=/);
    expect(JSON.stringify(s.data)).not.toContain(PASSWORD);
    const me = await t.admin('GET', '/me', t.withSession(s)); expect(me.status).toBe(200); expect((await me.json()).email).toBe(EMAIL);
    expect((await (await t.auth('GET', '/api/auth/session', { cookie: s.cookie })).json()).authenticated).toBe(true);
  });
  it('rejects wrong password, wrong code, wrong e-mail and missing code with one generic message', async () => {
    const t = await makePasswordEnv(); const code = await t.codeAt(); const msgs = new Set();
    for (const body of [{ email: EMAIL, password: 'nope-nope-nope-nope', code }, { email: EMAIL, password: PASSWORD, code: '000000' }, { email: 'x@y.co', password: PASSWORD, code }, { email: EMAIL, password: PASSWORD }, { email: EMAIL, password: PASSWORD, code, recovery: '' }]) {
      const r = await t.auth('POST', '/api/auth/login', { body }); if (body.code === code && body.password === PASSWORD && body.email === EMAIL) { expect(r.status).toBe(200); continue; } expect(r.status).toBe(401); msgs.add((await r.json()).error);
    }
    expect(msgs.size).toBe(1);
  });
  it('blocks TOTP replay: the same (or an older) code cannot create a second session', async () => {
    const t = await makePasswordEnv(); const code = await t.codeAt(); expect((await t.signIn({ code })).res.status).toBe(200);
    expect((await t.signIn({ code })).res.status).toBe(401); const old = await t.codeAt(t.now() - 30000); expect((await t.signIn({ code: old })).res.status).toBe(401);
    t.advance(60000); expect((await t.signIn()).res.status).toBe(200);
  });
  it('recovery codes work exactly once and are tracked', async () => {
    const t = await makePasswordEnv(); const rc = t.bundle.recoveryCodes[3];
    const a = await t.auth('POST', '/api/auth/login', { body: { email: EMAIL, password: PASSWORD, recovery: rc } }); expect(a.status).toBe(200); const d = await a.json(); expect(d.usedRecoveryCode).toBe(true); expect(d.recoveryRemaining).toBe(9);
    expect((await t.auth('POST', '/api/auth/login', { body: { email: EMAIL, password: PASSWORD, recovery: rc } })).status).toBe(401);
    expect((await t.auth('POST', '/api/auth/login', { body: { email: EMAIL, password: PASSWORD, recovery: 'AAAA-BBBB-CCCC-DDDD' } })).status).toBe(401);
    expect((await t.auth('POST', '/api/auth/login', { body: { email: EMAIL, password: 'wrong-wrong-wrong', recovery: t.bundle.recoveryCodes[4] } })).status).toBe(401); // recovery code alone is not enough
  });
  it('rate-limits repeated failures (429) even for the right password afterwards', async () => {
    const t = await makePasswordEnv(); for (let i = 0; i < LIMITS.perIp; i++) expect((await t.auth('POST', '/api/auth/login', { body: { email: EMAIL, password: 'bad-bad-bad-bad-bad', code: '111111' } })).status).toBe(401);
    const r = await t.auth('POST', '/api/auth/login', { body: { email: EMAIL, password: 'bad-bad-bad-bad-bad', code: '111111' } }); expect(r.status).toBe(429); expect(r.headers.get('Retry-After')).toBeTruthy();
    expect((await t.signIn()).res.status).toBe(429);
  });
  it('stores only hashes of session ids and no password or secret in D1', async () => {
    const t = await makePasswordEnv(); const s = await t.signIn(); const id = decodeURIComponent(s.cookie.split('=')[1]).split('.')[0];
    const dump = JSON.stringify(t.env.DB.raw.prepare('SELECT * FROM auth_sessions').all()) + JSON.stringify(t.env.DB.raw.prepare('SELECT * FROM audit_log').all());
    expect(dump).not.toContain(id); expect(dump).not.toContain(PASSWORD); expect(dump).not.toContain(t.bundle.AUTH_SECRET);
    expect(JSON.stringify(t.env.DB.raw.prepare('SELECT * FROM rate_limits').all())).not.toContain('127.0.0.1');
  });
  it('creates its tables on the first sign-in of an empty database', async () => {
    const t = await makePasswordEnv({ schema: false }); const s = await t.signIn(); expect(s.res.status).toBe(200);
    expect((await t.admin('GET', '/status', t.withSession(s))).status).toBe(200);
  });
});

describe('sessions, CSRF and logout', () => {
  it('refuses anonymous, forged, tampered and unrelated cookies on every admin route', async () => {
    const t = await makePasswordEnv(); const s = await t.signIn();
    for (const [m, p] of [['GET', '/me'], ['GET', '/articles'], ['GET', '/dashboard'], ['GET', '/export'], ['POST', '/restore'], ['PUT', '/settings'], ['GET', '/api-keys'], ['POST', '/media'], ['DELETE', '/articles/1']]) {
      expect((await t.admin(m, p, { headers: t.X })).status, p).toBe(401);
      expect((await t.admin(m, p, { cookie: '__Host-toolhub_admin=forged.value', headers: t.X })).status, p).toBe(401);
    }
    const [id, mac] = decodeURIComponent(s.cookie.split('=')[1]).split('.');
    expect((await t.admin('GET', '/me', { cookie: `__Host-toolhub_admin=${id}.${mac.slice(0, -2)}xx`, headers: { ...t.X, 'X-CSRF-Token': s.data.csrf } })).status).toBe(401);
    expect((await t.admin('GET', '/me', { cookie: `__Host-toolhub_admin=${t.K.randomToken(32)}.${mac}`, headers: t.X })).status).toBe(401);
  });
  it('requires the CSRF token and a same-origin request for every state-changing call', async () => {
    const t = await makePasswordEnv(); const s = await t.signIn(); const body = { name: 'k', scopes: ['articles:read'] };
    expect((await t.admin('POST', '/api-keys', { body, cookie: s.cookie, headers: t.X })).status).toBe(403);
    expect((await t.admin('POST', '/api-keys', { body, cookie: s.cookie, headers: { ...t.X, 'X-CSRF-Token': 'wrong' } })).status).toBe(403);
    expect((await t.admin('POST', '/api-keys', { body, cookie: s.cookie, headers: { 'X-CSRF-Token': s.data.csrf } })).status).toBe(403); // missing X-Requested-With
    expect((await t.admin('POST', '/api-keys', { body, cookie: s.cookie, headers: { ...t.X, 'X-CSRF-Token': s.data.csrf, Origin: 'https://evil.example' } })).status).toBe(403);
    expect((await t.admin('POST', '/api-keys', { body, ...t.withSession(s) })).status).toBe(201);
    const s2 = (t.advance(60000), await t.signIn()); expect((await t.admin('POST', '/api-keys', { body, cookie: s.cookie, headers: { ...t.X, 'X-CSRF-Token': s2.data.csrf } })).status).toBe(403); // token is bound to its session
  });
  it('login refuses cross-site posts', async () => {
    const t = await makePasswordEnv(); const r = await t.auth('POST', '/api/auth/login', { body: { email: EMAIL, password: PASSWORD, code: await t.codeAt() }, headers: { Origin: 'https://evil.example' } }); expect(r.status).toBe(403);
    expect((await t.req('POST', '/api/auth/login')).headers.get('X-Requested-With')).toBeNull();
  });
  it('expires sessions by idle time and absolute lifetime', async () => {
    const t = await makePasswordEnv(); let s = await t.signIn(); const api = (extra) => t.admin('GET', '/me', { ...t.withSession(s), ...extra });
    t.advance(IDLE_TTL + 1000); const call = async () => handleAdminApi2(t, s); const r = await call(); expect(r.status).toBe(401);
    t.advance(60000); s = await t.signIn(); for (let i = 0; i < 7; i++) { t.advance(3600e3); expect((await handleAdminApi2(t, s)).status).toBe(200); }
    t.advance(3600e3 + 1000); expect((await handleAdminApi2(t, s)).status).toBe(401); expect(SESSION_TTL).toBe(8 * 3600e3); void api;
  });
  it('logout invalidates the session on the server; logout-all ends every session', async () => {
    const t = await makePasswordEnv(); const a = await t.signIn(); t.advance(40000); const b = await t.signIn();
    const out = await t.auth('POST', '/api/auth/logout', { ...t.withSession(a) }); expect(out.status).toBe(200); expect(out.headers.get('Set-Cookie')).toMatch(/Max-Age=0/);
    expect((await handleAdminApi2(t, a)).status).toBe(401); expect((await handleAdminApi2(t, b)).status).toBe(200);
    expect((await t.auth('POST', '/api/auth/logout-all', { ...t.withSession(b) })).status).toBe(200); expect((await handleAdminApi2(t, b)).status).toBe(401);
    expect((await t.auth('POST', '/api/auth/logout', { cookie: b.cookie, headers: { ...t.X, 'X-CSRF-Token': 'bad' } })).status).toBe(200); // no session: harmless
  });
  it('keeps at most 5 sessions', async () => {
    const t = await makePasswordEnv(); const all = []; for (let i = 0; i < 7; i++) { all.push(await t.signIn()); t.advance(31000); }
    expect((await handleAdminApi2(t, all[0])).status).toBe(401); expect((await handleAdminApi2(t, all[6])).status).toBe(200);
  });
});

describe('mode isolation, API keys and page gate', () => {
  it('does not accept Cloudflare Access tokens once password sign-in is configured', async () => {
    const access = await (await import('../helpers/cms-env.js')).makeAccess(); const t = await makePasswordEnv({ vars: { ACCESS_TEAM_DOMAIN: access.TEAM, ACCESS_AUD: access.AUD, ADMIN_EMAILS: EMAIL } });
    const r = await t.admin('GET', '/me', { headers: { ...t.X, 'Cf-Access-Jwt-Assertion': await access.sign({ email: EMAIL }) } }); expect(r.status).toBe(401);
  });
  it('keeps API keys for /api/v1 working and never lets a session cookie reach /api/v1', async () => {
    const t = await makePasswordEnv(); const s = await t.signIn();
    const k = await (await t.admin('POST', '/api-keys', { body: { name: 'Muse', scopes: ['articles:read'] }, ...t.withSession(s) })).json();
    const v1 = (headers) => handlePublicApi(new Request('https://toolhub.test/api/v1/articles', { headers }), t.env);
    expect((await v1({ Authorization: `Bearer ${k.token}` })).status).toBe(200); expect((await v1({ Cookie: s.cookie })).status).toBe(401); expect((await v1({})).status).toBe(401);
  });
  it('redirects unauthenticated page loads to /admin-login/ and lets signed-in ones through', async () => {
    const t = await makePasswordEnv(); const g = (cookie) => adminGate(t.req('GET', '/admin/', { cookie }), t.env, { now: t.now() });
    const r = await g(); expect(r.status).toBe(303); expect(r.headers.get('Location')).toMatch(/^\/admin-login\/\?next=/); expect(r.headers.get('Cache-Control')).toBe('no-store');
    const s = await t.signIn(); expect(await g(s.cookie)).toBeNull();
  });
  it('status reports password mode', async () => {
    const t = await makePasswordEnv(); const s = await t.signIn(); const d = await (await t.admin('GET', '/status', t.withSession(s))).json(); expect(d.authMode).toBe('password'); expect(d.access).toBe(true);
  });
});
import { handleAdminApi } from '../../src/cms/adminApi.js';
const handleAdminApi2 = (t, s) => t.admin('GET', '/me', t.withSession(s));
