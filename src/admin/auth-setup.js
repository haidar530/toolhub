// Credential generator. Everything happens in this browser tab: nothing is sent anywhere, nothing is stored. The result is pasted into two Cloudflare secrets.
import { h } from '../client/ui.js';
import * as K from '../cms/authcrypto.js';
const root = document.getElementById('setup-root');
const say = (kind, text) => h('div', { class: `status ${kind}`, role: kind === 'err' ? 'alert' : 'status' }, text);
const PW_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789-_.!';
const genPassword = () => { const b = K.randomBytes(20); let s = ''; for (const x of b) s += PW_CHARS[x % PW_CHARS.length]; return s; };
const download = (name, text) => { const a = h('a', { href: URL.createObjectURL(new Blob([text], { type: 'text/plain' })), download: name }); document.body.append(a); a.click(); a.remove(); };
const copy = async (text, b) => { try { await navigator.clipboard.writeText(text); const t = b.textContent; b.textContent = 'Copied'; setTimeout(() => { b.textContent = t; }, 1500); } catch { b.textContent = 'Copy failed: select the text manually'; } };

function step1() {
  const email = h('input', { type: 'email', required: true, autocomplete: 'off', maxlength: 200, placeholder: 'you@example.com' });
  const password = h('input', { type: 'text', autocomplete: 'off', minlength: 14, maxlength: 256, spellcheck: false });
  const gen = h('button', { type: 'button', class: 'btn btn-secondary btn-sm' }, 'Generate a strong password');
  gen.addEventListener('click', () => { password.value = genPassword(); });
  const msg = h('div', { 'aria-live': 'polite' });
  const form = h('form', { class: 'card adm-panel' },
    h('p', {}, 'Step 1 of 3. Choose the administrator e-mail and a password (at least 14 characters). This page runs only in your browser. Nothing you type here leaves this tab.'),
    h('div', { class: 'field' }, h('label', {}, 'Administrator e-mail ', email)), h('div', { class: 'field' }, h('label', {}, 'Password (min. 14 characters) ', password), gen), h('button', { type: 'submit', class: 'btn btn-primary' }, 'Continue'), msg);
  form.addEventListener('submit', async (e) => {
    e.preventDefault(); msg.replaceChildren();
    if (password.value.length < 14) { msg.replaceChildren(say('err', 'The password must have at least 14 characters.')); return; }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.value.trim())) { msg.replaceChildren(say('err', 'Enter a valid e-mail address.')); return; }
    msg.replaceChildren(say('info', 'Generating (the password hash takes a moment)…'));
    const out = await K.buildCredentials({ email: email.value, password: password.value });
    step2(out, email.value.trim().toLowerCase(), password.value);
  });
  root.replaceChildren(form);
}

async function step2(out, email, pw) {
  const uri = K.otpauthUri({ issuer: 'ToolHubs24 admin', account: email, seed: out.seed });
  const canvas = h('canvas', { width: 220, height: 220, role: 'img', 'aria-label': 'QR code for your authenticator app' });
  try { const QR = (await import('qrcode')).default; await QR.toCanvas(canvas, uri, { width: 220, margin: 1 }); } catch { /* the manual key below still works */ }
  const code = h('input', { type: 'text', inputmode: 'numeric', autocomplete: 'off', maxlength: 8, pattern: '[0-9 ]*' });
  const msg = h('div', { 'aria-live': 'polite' });
  const form = h('form', { class: 'card adm-panel' },
    h('p', {}, 'Step 2 of 3. Add the account to an authenticator app (Google Authenticator, Microsoft Authenticator, Aegis, 1Password …) by scanning this code, or type the key by hand.'),
    canvas, h('p', {}, 'Manual key: ', h('code', { id: 'manual-key' }, out.seed.match(/.{1,4}/g).join(' '))),
    h('p', {}, 'Then enter the current 6-digit code to prove it works. Only after that are your secrets shown.'),
    h('div', { class: 'field' }, h('label', {}, '6-digit code ', code)), h('button', { type: 'submit', class: 'btn btn-primary' }, 'Verify and show my secrets'), msg);
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const ok = (await K.totpMatch(out.seed, code.value, Date.now())) !== null;
    if (!ok) { msg.replaceChildren(say('err', 'That code is not right. Check the phone clock and try the next code.')); return; }
    step3(out, email, pw);
  });
  root.replaceChildren(form);
}

function box(label, value, filename) {
  const ta = h('textarea', { readOnly: true, rows: value.length > 120 ? 6 : 2, class: 'adm-source', 'aria-label': label, style: { minHeight: '0' } }); ta.value = value;
  const c = h('button', { type: 'button', class: 'btn btn-secondary btn-sm' }, 'Copy'); c.addEventListener('click', () => copy(value, c));
  return h('div', { class: 'field' }, h('strong', {}, label), ta, h('div', { class: 'adm-actions' }, c, filename ? (() => { const d = h('button', { type: 'button', class: 'btn btn-secondary btn-sm' }, 'Download'); d.addEventListener('click', () => download(filename, value)); return d; })() : null));
}
function step3(out, email, pw) {
  const recText = out.recoveryCodes.join('\n');
  root.replaceChildren(h('div', { class: 'card adm-panel' },
    h('p', {}, 'Step 3 of 3. Save everything below now. It is shown only once and this page keeps nothing.'),
    say('warn', 'Never put these values in GitHub, e-mail or chat. Store the password and recovery codes in a password manager or print them.'),
    h('h2', {}, '1. Cloudflare secrets'), h('p', {}, 'Add both as type “Secret” (Pages project → Settings → Variables and Secrets).'),
    box('Secret named AUTH_SECRET', out.AUTH_SECRET), box('Secret named ADMIN_CREDENTIALS', out.ADMIN_CREDENTIALS),
    h('h2', {}, '2. Keep for yourself'), box('Your e-mail', email), box('Your password', pw), box('Recovery codes (each works once, for a lost authenticator)', recText, 'recovery-codes.txt'),
    h('p', {}, 'Then redeploy the Pages project and sign in at ', h('a', { href: '/admin-login/' }, '/admin-login/'), '. Full steps: ADMIN-SETUP.md.')));
}
step1();
