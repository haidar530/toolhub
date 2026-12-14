// Password + authenticator test environment: real generated credentials, D1 double, helpers to sign in with a computed TOTP code.
import { makeEnv } from './cms-env.js';
import * as K from '../../src/cms/authcrypto.js';
import { handleAuth } from '../../src/cms/passauth.js';
import { handleAdminApi } from '../../src/cms/adminApi.js';

export const EMAIL = 'owner@example.com', PASSWORD = 'correct horse battery staple 42';
export async function makePasswordEnv({ schema = true, vars = {} } = {}) {
  const bundle = await K.buildCredentials({ email: EMAIL, password: PASSWORD });
  const t = await makeEnv({ schema, vars: { AUTH_SECRET: bundle.AUTH_SECRET, ADMIN_CREDENTIALS: bundle.ADMIN_CREDENTIALS, ACCESS_TEAM_DOMAIN: undefined, ACCESS_AUD: undefined, ADMIN_EMAILS: undefined, ...vars } });
  let clock = Date.now(); const now = () => clock; const advance = (ms) => { clock += ms; };
  const X = { 'X-Requested-With': 'toolhub-admin' };
  const req = (method, path, { body, headers = {}, cookie } = {}) => new Request('https://toolhub.test' + path, { method, headers: { ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}), ...(cookie ? { Cookie: cookie } : {}), ...headers }, body: body !== undefined ? JSON.stringify(body) : undefined });
  const auth = (method, path, o = {}) => handleAuth(req(method, path, { ...o, headers: { ...X, ...(o.headers || {}) } }), t.env, { now: now() });
  const admin = (method, path, o = {}) => handleAdminApi(req(method, '/api/admin' + path, o), t.env, { now: now() });
  const codeAt = (ms = now()) => K.totpCode(bundle.seed, K.totpStep(ms));
  const cookieOf = (res) => (res.headers.get('Set-Cookie') || '').split(';')[0];
  async function signIn(o = {}) {
    const res = await auth('POST', '/api/auth/login', { body: { email: EMAIL, password: PASSWORD, code: o.code ?? await codeAt(), ...(o.recovery ? { recovery: o.recovery, code: undefined } : {}) } });
    const data = await res.clone().json().catch(() => ({})); return { res, data, cookie: cookieOf(res) };
  }
  const withSession = (s, extra = {}) => ({ cookie: s.cookie, headers: { ...X, 'X-CSRF-Token': s.data.csrf, ...extra } });
  return { ...t, bundle, auth, admin, req, signIn, withSession, codeAt, advance, now, X, K };
}
