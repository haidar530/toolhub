// End-to-end test of the password + authenticator sign-in in a real browser: the credential generator, sign-in, protected pages, logout, lockout.
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import { pw, dist, record, results } from './lib.js';
import { makeEnv } from '../helpers/cms-env.js';
import * as K from '../../src/cms/authcrypto.js';
import { handleAdminApi, adminGate } from '../../src/cms/adminApi.js';
import { handleAuth } from '../../src/cms/passauth.js';
import { serve } from '../../scripts/serve.js';
const require = createRequire(import.meta.url);
const axeSrc = fs.readFileSync(require.resolve('axe-core/axe.min.js'), 'utf8');
const out = path.resolve(path.dirname(fileURLToPath(import.meta.url)), 'output');
const ok = (c, m) => { if (!c) throw new Error(m || 'assertion failed'); };
const eq = (a, b, m = '') => { if (a !== b) throw new Error(`${m} expected ${JSON.stringify(b)} but got ${JSON.stringify(a)}`); };
const PORT = Number(process.env.AUTH_E2E_PORT || 4420);

const T = await makeEnv({ vars: { ACCESS_TEAM_DOMAIN: undefined, ACCESS_AUD: undefined, ADMIN_EMAILS: undefined } });
const staticServer = await serve(dist, PORT + 1);
T.env.ASSETS = { fetch: async (req) => fetch(`http://localhost:${PORT + 1}${new URL(typeof req === 'string' ? req : req.url).pathname}`) };
const cspHeader = (fs.readFileSync(path.join(dist, '_headers'), 'utf8').match(/Content-Security-Policy: (.*)/) || [])[1];
const server = http.createServer(async (nreq, nres) => {
  const url = new URL(nreq.url, `http://localhost:${PORT}`); const chunks = []; for await (const c of nreq) chunks.push(c);
  const headers = new Headers(); for (const [k, v] of Object.entries(nreq.headers)) headers.set(k, String(v)); headers.set('host', url.host);
  const body = chunks.length && !['GET', 'HEAD'].includes(nreq.method) ? Buffer.concat(chunks) : undefined;
  const req = new Request(`http://localhost:${PORT}${nreq.url}`, { method: nreq.method, headers, body }); let res;
  try {
    if (url.pathname.startsWith('/api/auth')) res = await handleAuth(req, T.env);
    else if (url.pathname.startsWith('/api/admin')) res = await handleAdminApi(req, T.env);
    else if (url.pathname.startsWith('/admin/')) { const denied = await adminGate(req, T.env); res = denied || await fetch(`http://localhost:${PORT + 1}${url.pathname}`); }
    else res = await fetch(`http://localhost:${PORT + 1}${url.pathname}`, { redirect: 'manual' });
  } catch (e) { res = new Response('server error: ' + e.message, { status: 500 }); }
  const h = Object.fromEntries(res.headers); delete h['content-encoding']; delete h['content-length']; if (cspHeader) h['content-security-policy'] ||= cspHeader;
  nres.writeHead(res.status, h); nres.end(Buffer.from(await res.arrayBuffer()));
});
await new Promise((r) => server.listen(PORT, r));
const base = `http://localhost:${PORT}`;
const browser = await pw.chromium.launch({ args: ['--no-sandbox'] });
async function test(name, fn) {
  const context = await browser.newContext({ viewport: { width: 1100, height: 1000 } }); const page = await context.newPage(); const errors = [];
  page.on('pageerror', (e) => errors.push('pageerror: ' + e.message)); page.on('console', (m) => { if (m.type() === 'error' && !/status of (401|403|429|503)/.test(m.text())) errors.push('console: ' + m.text()); });
  try { await fn(page, context); if (errors.length) throw new Error('runtime errors: ' + errors.join(' | ').slice(0, 300)); record('auth: ' + name, true); } catch (e) { record('auth: ' + name, false, String(e.message).split('\n')[0].slice(0, 300)); }
  await context.close();
}
const axe = async (p) => { await p.evaluate(axeSrc); return (await p.evaluate(async () => (await window.axe.run(document, { runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'best-practice'] } })).violations.filter((v) => v.impact === 'serious' || v.impact === 'critical').map((v) => v.id + ': ' + v.nodes.length))).join(','); };
const EMAIL = 'owner@example.com'; let bundle = null, password = '';

await test('before setup: sign-in page says it is not configured and admin is closed', async (p) => {
  await p.goto(base + '/admin-login/'); await p.getByText('Sign-in is not set up yet').waitFor();
  const r = await p.request.get(base + '/api/admin/me', { headers: { 'X-Requested-With': 'toolhub-admin' } }); eq(r.status(), 503);
  const g = await p.request.get(base + '/admin/', { maxRedirects: 0 }); eq(g.status(), 503);
});
await test('setup page generates credentials in the browser with no network requests and enforces the authenticator check', async (p) => {
  const external = []; p.on('request', (r) => { const u = new URL(r.url()); if (u.origin !== base) external.push(r.url()); else if (r.method() !== 'GET' || /\/api\//.test(u.pathname)) external.push(r.method() + ' ' + u.pathname); });
  await p.goto(base + '/auth-setup/'); eq(await p.locator('meta[name=robots]').getAttribute('content'), 'noindex,nofollow');
  eq(await axe(p), '', 'setup axe step 1');
  await p.getByLabel('Administrator e-mail').fill(EMAIL); await p.getByRole('button', { name: 'Generate a strong password' }).click(); password = await p.getByLabel(/^Password/).inputValue(); ok(password.length >= 14, 'generated password is long');
  await p.getByLabel(/^Password/).fill('short'); await p.getByRole('button', { name: 'Continue' }).click(); await p.getByText('at least 14 characters').waitFor(); await p.getByLabel(/^Password/).fill(password);
  await p.getByRole('button', { name: 'Continue' }).click(); await p.locator('#manual-key').waitFor({ timeout: 20000 });
  eq(await axe(p), '', 'setup axe step 2');
  const seed = (await p.locator('#manual-key').innerText()).replace(/\s/g, ''); eq(seed.length, 32);
  await p.getByLabel(/6-digit/).fill('000000'); await p.getByRole('button', { name: /Verify/ }).click(); await p.getByText('That code is not right').waitFor(); ok(!(await p.getByLabel('Secret named AUTH_SECRET').count()), 'secrets hidden until verified');
  await p.getByLabel(/6-digit/).fill(await K.totpCode(seed, K.totpStep(Date.now()))); await p.getByRole('button', { name: /Verify/ }).click(); await p.getByLabel('Secret named AUTH_SECRET').waitFor();
  eq(await axe(p), '', 'setup axe step 3');
  const secret = await p.getByLabel('Secret named AUTH_SECRET').inputValue(), creds = await p.getByLabel('Secret named ADMIN_CREDENTIALS').inputValue(), rec = (await p.getByLabel(/Recovery codes/).inputValue()).split('\n');
  eq(rec.length, 10); ok(secret.length >= 32); eq(JSON.parse(creds).totp, seed); ok(!creds.includes(password), 'password is not in the credentials');
  eq(external.join(','), '', 'no network requests besides static files');
  bundle = { secret, creds, seed, rec };
});
// "Add the two secrets in Cloudflare and redeploy" = give the server these two variables.
T.env.AUTH_SECRET = bundle?.secret; T.env.ADMIN_CREDENTIALS = bundle?.creds;

const fillLogin = async (p, { pass = password, code }) => { await p.getByLabel('E-mail').fill(EMAIL); await p.getByLabel('Password').fill(pass); await p.getByLabel(/Authenticator code/).fill(code); await p.getByRole('button', { name: 'Sign in' }).click(); };
await test('admin pages redirect to sign-in; wrong credentials show one generic error', async (p) => {
  await p.goto(base + '/admin/'); await p.waitForURL(/\/admin-login\/\?next=/); eq(await p.locator('meta[name=robots]').getAttribute('content'), 'noindex,nofollow');
  eq(await axe(p), '', 'login axe');
  await fillLogin(p, { pass: 'wrong-wrong-wrong-wrong', code: '123456' }); await p.getByRole('alert').waitFor(); const a = await p.getByRole('alert').innerText();
  await p.getByLabel('Password').fill(password); await p.getByLabel(/Authenticator code/).fill('000000'); await p.getByRole('button', { name: 'Sign in' }).click(); await p.waitForFunction(() => document.querySelector('[role=alert]')?.textContent.includes('Sign-in failed'));
  ok(a.includes('Sign-in failed'), 'generic message'); ok(!/password is wrong|code is wrong/i.test(a), 'does not reveal which factor failed');
  eq((await p.request.get(base + '/api/admin/articles')).status(), 401);
});
await test('sign in with the generated password and authenticator code, use the dashboard, sign out', async (p, ctx) => {
  await p.goto(base + '/admin/#/website'); await p.waitForURL(/admin-login/); await fillLogin(p, { code: await K.totpCode(bundle.seed, K.totpStep(Date.now())) });
  await p.waitForURL(/\/admin\//); await p.getByRole('heading', { name: 'Manage your website' }).waitFor();
  const cookies = await ctx.cookies(); const c = cookies.find((x) => /toolhub_admin/.test(x.name)); ok(c && c.httpOnly && c.sameSite === 'Strict', 'session cookie is HttpOnly + SameSite=Strict');
  ok(!(await p.evaluate(() => document.cookie)).includes('toolhub_admin'), 'cookie is not readable from JavaScript');
  await p.getByRole('button', { name: 'Set up database' }).click({ timeout: 1500 }).catch(() => {});
  await p.goto(base + '/admin/#/api'); await p.getByRole('heading', { name: /API keys/ }).first().waitFor();
  eq(await axe(p), '', 'admin axe');
  const status = await (await p.request.get(base + '/api/admin/status')).json(); eq(status.authMode, 'password');
  // a state-changing call without the CSRF token is refused even with the valid cookie
  eq((await p.request.post(base + '/api/admin/api-keys', { headers: { 'X-Requested-With': 'toolhub-admin' }, data: { name: 'x', scopes: ['articles:read'] } })).status(), 403);
  await p.getByRole('button', { name: 'Sign out', exact: true }).click(); await p.waitForURL(/admin-login/);
  eq((await p.request.get(base + '/api/admin/articles')).status(), 401); await p.goto(base + '/admin/'); await p.waitForURL(/admin-login/);
});
await test('a recovery code signs in once and cannot be reused', async (p) => {
  const go = async (rc) => { await p.goto(base + '/admin-login/'); await p.getByLabel('E-mail').fill(EMAIL); await p.getByLabel('Password').fill(password); await p.getByRole('button', { name: /recovery code instead/ }).click(); await p.getByLabel('Recovery code').fill(rc); await p.getByRole('button', { name: 'Sign in' }).click(); };
  await go(bundle.rec[0]); await p.waitForURL(/\/admin\//); await p.getByText(/used a recovery code. 9 recovery codes remain/).waitFor();
  await p.request.post(base + '/api/auth/logout', { headers: { 'X-Requested-With': 'toolhub-admin' } });
  await p.context().clearCookies(); await go(bundle.rec[0]); await p.getByRole('alert').waitFor(); ok(/admin-login/.test(p.url()), 'reused recovery code is refused');
});
await test('repeated failures lock sign-in (even with correct credentials) and the page says so', async (p) => {
  for (let i = 0; i < 10; i++) { const r = await p.request.post(base + '/api/auth/login', { headers: { 'X-Requested-With': 'toolhub-admin' }, data: { email: EMAIL, password: 'bad-bad-bad-bad', code: '111111' } }); if (r.status() === 429) break; }
  await p.goto(base + '/admin-login/'); await fillLogin(p, { code: await K.totpCode(bundle.seed, K.totpStep(Date.now() + 30000)) }); await p.getByText(/Too many sign-in attempts/).waitFor();
});
await browser.close(); server.close(); staticServer.close();
const failed = results.filter((r) => r.name.startsWith('auth:') && !r.ok); console.log(`\n${results.length - failed.length}/${results.length} passed`);
fs.mkdirSync(out, { recursive: true }); fs.writeFileSync(path.join(out, 'auth.json'), JSON.stringify(results, null, 1)); process.exit(failed.length ? 1 : 0);
