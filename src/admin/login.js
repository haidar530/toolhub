// Sign-in page: e-mail + password + authenticator code (or a single-use recovery code). The server never says which part was wrong.
import { h } from '../client/ui.js';
const root = document.getElementById('login-root');
const next = (() => { const n = new URLSearchParams(location.search).get('next') || '/admin/'; return /^\/admin\/[A-Za-z0-9_\-./?=&%#]*$/.test(n) || n === '/admin/' ? n : '/admin/'; })();
const post = (path, body) => fetch('/api/auth' + path, { method: 'POST', headers: { 'X-Requested-With': 'toolhub-admin', 'Content-Type': 'application/json' }, body: JSON.stringify(body || {}), credentials: 'same-origin' });
const say = (box, kind, text) => box.replaceChildren(h('div', { class: `status ${kind}`, role: kind === 'err' ? 'alert' : 'status' }, text));

async function main() {
  let st = { configured: true };
  try { st = await (await fetch('/api/auth/status', { credentials: 'same-origin' })).json(); } catch { /* shown below */ }
  try { const s = await (await fetch('/api/auth/session', { credentials: 'same-origin' })).json(); if (s.authenticated) { location.replace(next); return; } } catch { /* ignore */ }
  const msg = h('div', { 'aria-live': 'polite' });
  if (!st.configured) { root.replaceChildren(h('p', { class: 'status warn' }, 'Sign-in is not set up yet. Open the setup page, create your credentials and add them to Cloudflare (see ADMIN-SETUP.md).'), h('p', {}, h('a', { href: '/auth-setup/' }, 'Open the setup page'))); return; }
  const email = h('input', { type: 'email', name: 'email', autocomplete: 'username', required: true, maxlength: 200 });
  const password = h('input', { type: 'password', name: 'password', autocomplete: 'current-password', required: true, maxlength: 256 });
  const code = h('input', { type: 'text', name: 'code', inputmode: 'numeric', autocomplete: 'one-time-code', pattern: '[0-9 ]*', maxlength: 8 });
  const recovery = h('input', { type: 'text', name: 'recovery', autocomplete: 'off', maxlength: 40, spellcheck: false });
  const recWrap = h('div', { class: 'field', hidden: true }, h('label', {}, 'Recovery code ', recovery), h('span', { class: 'hint' }, 'Each recovery code works once. Use it only if you lost your authenticator app.'));
  const codeWrap = h('div', { class: 'field' }, h('label', {}, 'Authenticator code (6 digits) ', code));
  const toggle = h('button', { type: 'button', class: 'btn btn-secondary btn-sm' }, 'Use a recovery code instead');
  toggle.addEventListener('click', () => { const on = recWrap.hidden; recWrap.hidden = !on; codeWrap.hidden = on; toggle.textContent = on ? 'Use the authenticator code instead' : 'Use a recovery code instead'; (on ? recovery : code).focus(); });
  const submit = h('button', { type: 'submit', class: 'btn btn-primary' }, 'Sign in');
  const form = h('form', { class: 'card adm-panel', autocomplete: 'on', novalidate: false },
    h('div', { class: 'field' }, h('label', {}, 'E-mail ', email)), h('div', { class: 'field' }, h('label', {}, 'Password ', password)), codeWrap, recWrap, h('div', { class: 'adm-actions' }, submit, toggle), msg);
  form.addEventListener('submit', async (e) => {
    e.preventDefault(); submit.disabled = true; say(msg, 'info', 'Signing in…');
    try {
      const body = { email: email.value, password: password.value }; if (!recWrap.hidden) body.recovery = recovery.value; else body.code = code.value;
      const res = await post('/login', body); const data = await res.json().catch(() => ({}));
      if (!res.ok) { say(msg, 'err', data.error || `Sign-in failed (${res.status})`); password.value = ''; code.value = ''; recovery.value = ''; submit.disabled = false; return; }
      password.value = ''; code.value = ''; recovery.value = '';
      sessionStorage.setItem('toolhub-admin-note', data.usedRecoveryCode ? `You used a recovery code. ${data.recoveryRemaining} recovery codes remain. Consider generating new credentials.` : '');
      location.replace(next);
    } catch { say(msg, 'err', 'Could not reach the server. Check your connection.'); submit.disabled = false; }
  });
  root.replaceChildren(form, h('p', { class: 'muted' }, 'Lost your authenticator or password? See “Account recovery” in ADMIN-SETUP.md.'));
}
main();
