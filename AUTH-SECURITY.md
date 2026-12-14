# Admin sign-in: design, threat model and recovery

The admin area (`/admin/*`, `/api/admin/*`) is protected by a built-in **password + authenticator-app (TOTP)** sign-in. It is free, needs no payment method, uses only the D1 database you already have, and does not depend on the domain or brand name. Setup steps: `ADMIN-SETUP.md` (Cloudflare dashboard only). Cloudflare Access can still be used instead (it asks for a payment method), but it is ignored once `AUTH_SECRET` and `ADMIN_CREDENTIALS` are configured.

## Where each secret lives
| Item | Stored | Notes |
|---|---|---|
| `AUTH_SECRET` | Cloudflare **secret** | ≥ 32 random chars, made in your browser by `/auth-setup/`. Used as a pepper for the password hash, to sign session cookies, CSRF tokens and recovery-code hashes, and to hash IP addresses. |
| `ADMIN_CREDENTIALS` | Cloudflare **secret** | JSON: e-mail, PBKDF2-SHA256 password hash (100,000 iterations, random salt, pre-hashed with `HMAC(AUTH_SECRET, password)`), the authenticator seed, and 10 HMAC hashes of recovery codes. The plain password and recovery codes are **not** in it. |
| Sessions | D1 `auth_sessions` | Only the SHA-256 of the session id. |
| Used authenticator steps / recovery codes | D1 `auth_totp_used`, `auth_recovery_used` | Replay protection. |
| Rate-limit counters | D1 `rate_limits` | IPs appear only as a keyed hash. |
Nothing secret is written to GitHub, build logs, the audit log or API responses. The setup page runs only in the browser (verified by an automated test that records every network request).

Credentials are in environment secrets, not in D1, on purpose: a stolen session or a database backup can never reveal or change the credentials, and there is no “first visitor becomes admin” window.

## Sign-in flow
1. `POST /api/auth/login` with e-mail, password and either the 6-digit code **or** a recovery code. Same-origin only (Origin / `X-Requested-With` checks).
2. Rate limit first: 8 attempts per IP per 15 min, 40 per 15 min globally, 60 per IP per day → `429`.
3. Password hashing work is always done (also for a wrong e-mail); the reply never says which factor failed.
4. TOTP (RFC 6238, SHA-1, 6 digits, 30 s, ±1 step). **Replay protection:** an accepted step must be newer than every step already used, and is recorded; the same code cannot be used twice, even within its validity window. Recovery codes (80 bit) work once.
5. A session is created: 8 h absolute, 2 h idle, max 5 per account. Cookie `__Host-toolhub_admin` (`HttpOnly; Secure; SameSite=Strict; Path=/`, no `Domain`). On plain `http://localhost` (tests only) the `Secure`/`__Host-` parts are dropped.
6. `GET /api/auth/session` gives the page a **CSRF token** bound to that session. Every state-changing admin request needs the cookie **and** `X-CSRF-Token` **and** `X-Requested-With: toolhub-admin` **and** a same-origin `Origin`/`Sec-Fetch-Site`.
7. **Logout** deletes the server-side session; **Sign out everywhere** deletes all sessions. A stolen cookie dies at logout.

## What is protected
`/admin/*` pages (redirect to `/admin-login/`), every `/api/admin/*` route (401 without session, 403 without CSRF), website settings, backup/restore, media, API-key management. `/api/v1/*` (Muse AI and other tools) is authenticated **only** by API keys; a session cookie never works there and API keys never work for `/api/admin`. Public pages and `/api/site-settings` (public brand data only) are unchanged. If the secrets are missing or malformed, everything admin is closed (503).

## Account recovery and password reset
There is deliberately no e-mail “reset link” (it would be an extra way in). The owner of the Cloudflare account is the recovery authority:
* **Lost authenticator:** sign in with password + a recovery code, then regenerate credentials at `/auth-setup/` and replace both secrets.
* **Forgot password, or lost everything:** open `/auth-setup/`, generate new credentials, replace `AUTH_SECRET` and `ADMIN_CREDENTIALS` in Cloudflare, redeploy. This also invalidates all sessions and old recovery codes. Content, API keys and settings are untouched.
Keep the password and recovery codes in a password manager or printed. Change the credentials if a recovery code was used (the sign-in page tells you how many remain).

## Domain and brand changes
Nothing here depends on the domain or brand name: no callback URLs, no allow-listed hostnames. The cookie belongs to whichever host you sign in on; after moving to a custom domain you simply sign in again there. Changing the brand in Website settings does not touch the sign-in.

## Known limits and trade-offs
* **PBKDF2 is capped at 100,000 iterations on Cloudflare Workers.** This is lower than current general guidance for stand-alone password hashes. It is compensated by the secret pepper (`AUTH_SECRET`, never in the database or hash), a random salt, mandatory second factor, and the rate limits. Anyone able to read both Cloudflare secrets already has full control of the site anyway.
* **Global lockout:** because the per-IP limit can be bypassed by an attacker using many IPs, there is also a global limit (40 attempts / 15 min). An attacker can use it to keep you locked out for 15 minutes (denial of service) but never to get in. Waiting is the remedy.
* A single administrator account (by design, minimal attack surface). Multi-user roles are not implemented.
* Changing the password from inside the dashboard is not offered (credentials live in Cloudflare secrets); use the reset steps above.
* Real Cloudflare behaviour (secrets, redeploy, D1 latency) has been exercised only through test doubles until you do the preview run in `ADMIN-SETUP.md`.

## Tests
`tests/unit/auth.test.js` (RFC 6238 vectors, hashing, wrong factors with generic errors, TOTP/recovery replay, rate limiting, hashed storage, cookie flags, forged/tampered/expired/idle sessions, CSRF, logout, 5-session cap, Access tokens rejected in password mode, API keys vs. cookies, page redirect) and `tests/e2e/auth.js` (real browser: setup page with zero network requests, sign-in, protected pages, logout, recovery code, lockout, axe).
