// Cryptographic helpers for the built-in admin sign-in (password + authenticator app). Pure Web Crypto, so the same code runs in the browser
// (the credential generator page), in Cloudflare Workers/Pages Functions (verification) and in Node (tests). No secrets are logged or stored here.
const enc = new TextEncoder();
export const PBKDF2_ITERATIONS = 100000; // the maximum Cloudflare Workers allow for PBKDF2; the password is also peppered with AUTH_SECRET (see passwordHash)

export const bytesToB64u = (b) => { let s = ''; for (const x of b) s += String.fromCharCode(x); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); };
export const b64uToBytes = (s) => { s = String(s).replace(/-/g, '+').replace(/_/g, '/'); s += '='.repeat((4 - (s.length % 4)) % 4); const bin = atob(s); return Uint8Array.from(bin, (c) => c.charCodeAt(0)); };
export const bytesToHex = (b) => [...b].map((x) => x.toString(16).padStart(2, '0')).join('');
export const randomBytes = (n) => crypto.getRandomValues(new Uint8Array(n));

const B32 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
export const base32Encode = (bytes) => { let bits = 0, v = 0, out = ''; for (const b of bytes) { v = (v << 8) | b; bits += 8; while (bits >= 5) { out += B32[(v >>> (bits - 5)) & 31]; bits -= 5; } } if (bits) out += B32[(v << (5 - bits)) & 31]; return out; };
export const base32Decode = (s) => { const clean = String(s).toUpperCase().replace(/[\s=-]/g, ''); let bits = 0, v = 0; const out = []; for (const ch of clean) { const i = B32.indexOf(ch); if (i < 0) throw new Error('invalid base32'); v = (v << 5) | i; bits += 5; if (bits >= 8) { out.push((v >>> (bits - 8)) & 255); bits -= 8; } } return Uint8Array.from(out); };

/** Constant-time comparison of two strings (lengths are not secret). */
export function safeEqual(a, b) { a = String(a); b = String(b); let d = a.length ^ b.length; const n = Math.max(a.length, b.length); for (let i = 0; i < n; i++) d |= (a.charCodeAt(i) || 0) ^ (b.charCodeAt(i) || 0); return d === 0; }

export async function hmac(secret, message, hash = 'SHA-256') {
  const key = await crypto.subtle.importKey('raw', typeof secret === 'string' ? enc.encode(secret) : secret, { name: 'HMAC', hash }, false, ['sign']);
  return new Uint8Array(await crypto.subtle.sign('HMAC', key, typeof message === 'string' ? enc.encode(message) : message));
}
export const hmacHex = async (secret, message) => bytesToHex(await hmac(secret, message));

// ---- passwords: PBKDF2-SHA-256 over HMAC(AUTH_SECRET, password) with a random salt. Stored as pbkdf2-sha256$iterations$salt$hash
async function derive(password, secret, salt, iterations) {
  const pre = await hmac(secret, String(password).normalize('NFKC'));
  const key = await crypto.subtle.importKey('raw', pre, 'PBKDF2', false, ['deriveBits']);
  return new Uint8Array(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations }, key, 256));
}
export async function passwordHash(password, secret, { iterations = PBKDF2_ITERATIONS, salt = randomBytes(16) } = {}) { return `pbkdf2-sha256$${iterations}$${bytesToB64u(salt)}$${bytesToB64u(await derive(password, secret, salt, iterations))}`; }
export async function passwordVerify(password, secret, record) {
  const m = /^pbkdf2-sha256\$(\d{4,6})\$([A-Za-z0-9_-]{16,64})\$([A-Za-z0-9_-]{43})$/.exec(String(record || '')); if (!m) return false;
  const iterations = Number(m[1]); if (iterations > PBKDF2_ITERATIONS || iterations < 10000) return false;
  return safeEqual(bytesToB64u(await derive(password, secret, b64uToBytes(m[2]), iterations)), m[3]);
}
/** Same amount of work as a real check, used when the e-mail is unknown, so timing does not reveal which part was wrong. */
export const dummyPasswordWork = (password, secret) => derive(password, secret, new Uint8Array(16), PBKDF2_ITERATIONS);

// ---- TOTP (RFC 6238, SHA-1, 6 digits, 30 s): works with Google Authenticator, Microsoft Authenticator, Authy, 1Password, Bitwarden…
export const TOTP_PERIOD = 30;
export async function totpCode(seedB32, step) {
  const msg = new Uint8Array(8); new DataView(msg.buffer).setUint32(4, step >>> 0); new DataView(msg.buffer).setUint32(0, Math.floor(step / 2 ** 32));
  const h = await hmac(base32Decode(seedB32), msg, 'SHA-1'); const o = h[h.length - 1] & 15;
  const n = ((h[o] & 127) << 24) | (h[o + 1] << 16) | (h[o + 2] << 8) | h[o + 3]; return String(n % 1000000).padStart(6, '0');
}
export const totpStep = (nowMs) => Math.floor(nowMs / 1000 / TOTP_PERIOD);
/** Returns the matching time step (within ±1 step of now) or null. The caller must reject steps that were already used (replay protection). */
export async function totpMatch(seedB32, code, nowMs, window = 1) {
  const c = String(code || '').replace(/\s/g, ''); if (!/^\d{6}$/.test(c)) return null; const s = totpStep(nowMs); let hit = null;
  for (let d = -window; d <= window; d++) { const ok = safeEqual(await totpCode(seedB32, s + d), c); if (ok && hit === null) hit = s + d; } // always checks all steps
  return hit;
}
export const otpauthUri = ({ issuer, account, seed }) => `otpauth://totp/${encodeURIComponent(issuer)}:${encodeURIComponent(account)}?secret=${seed}&issuer=${encodeURIComponent(issuer)}&algorithm=SHA1&digits=6&period=${TOTP_PERIOD}`;

// ---- recovery codes: 10 single-use codes (80 bits each). Only HMAC hashes are kept in the credentials; used codes are recorded in D1.
export const normalizeRecovery = (c) => String(c || '').toUpperCase().replace(/[^A-Z2-7]/g, '');
export const formatRecovery = (raw) => raw.match(/.{1,4}/g).join('-');
export const recoveryHash = (secret, code) => hmacHex(secret, 'recovery:' + normalizeRecovery(code));
export async function makeRecoveryCodes(secret, n = 10) {
  const codes = [], hashes = []; for (let i = 0; i < n; i++) { const raw = base32Encode(randomBytes(10)); codes.push(formatRecovery(raw)); hashes.push(await recoveryHash(secret, raw)); } return { codes, hashes };
}

// ---- signed values (session cookie, CSRF token)
export const sign = async (secret, label, value) => bytesToB64u(await hmac(secret, `${label}:${value}`));
export const randomToken = (bytes = 32) => bytesToB64u(randomBytes(bytes));
export const sha256Hex = async (s) => bytesToHex(new Uint8Array(await crypto.subtle.digest('SHA-256', enc.encode(s))));

/** Build the credentials a Cloudflare administrator pastes into the dashboard. Runs in the browser setup page. */
export async function buildCredentials({ email, password, secret = randomToken(32), seed = base32Encode(randomBytes(20)) }) {
  const rec = await makeRecoveryCodes(secret);
  const credentials = { v: 1, email: String(email).trim().toLowerCase(), pw: await passwordHash(password, secret), totp: seed, rec: rec.hashes };
  return { AUTH_SECRET: secret, ADMIN_CREDENTIALS: JSON.stringify(credentials), seed, recoveryCodes: rec.codes };
}
