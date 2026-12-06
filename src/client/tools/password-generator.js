import { h, button, copyButton, field, statusBox } from '../ui.js';
import { generatePassword, entropyBits, poolSize, strengthLabel } from '../../engines/utility/password.js';
export default (root) => {
  const len = h('input', { type: 'range', min: 8, max: 64, value: 16, 'aria-label': 'Password length' }); const lenN = h('input', { type: 'number', min: 4, max: 128, value: 16, style: { maxWidth: '100px' }, 'aria-label': 'Length (number)' });
  const cb = (label, on = true) => { const c = h('input', { type: 'checkbox', checked: on }); c.addEventListener('change', gen); return [h('label', { class: 'check' }, c, label), c]; };
  const [l1, lo] = cb('Lowercase (a–z)'), [l2, up] = cb('Uppercase (A–Z)'), [l3, di] = cb('Numbers (0–9)'), [l4, sy] = cb('Symbols (!@#$…)'), [l5, am] = cb('Avoid look-alike characters (O 0 l 1 I)', false);
  const out = h('output', { class: 'result-box', style: { fontSize: '1.4rem', wordBreak: 'break-all', userSelect: 'all' }, 'aria-live': 'polite' }); const meter = h('p', { 'aria-live': 'polite' }); const msg = statusBox();
  function gen() {
    msg.clear(); const n = Number(lenN.value);
    try { const o = { length: n, lower: lo.checked, upper: up.checked, digits: di.checked, symbols: sy.checked, excludeAmbiguous: am.checked }; out.textContent = generatePassword(o); const bits = entropyBits(n, poolSize(o)); meter.textContent = `Strength: ${strengthLabel(bits)} (about ${bits} bits of entropy)`; }
    catch (e) { out.textContent = ''; meter.textContent = ''; msg.set('err', e.message); }
  }
  len.addEventListener('input', () => { lenN.value = len.value; gen(); }); lenN.addEventListener('input', () => { len.value = Math.min(64, Math.max(8, lenN.value)); gen(); });
  root.append(out, meter, msg, h('div', { class: 'actions' }, button('Generate new password', gen, 'btn-primary'), copyButton(() => out.textContent, 'Copy password')), h('div', { class: 'row', style: { marginTop: '1rem', alignItems: 'end' } }, field('Length', len), field('Exact length', lenN)), h('div', { class: 'row' }, l1, l2, l3, l4), l5, h('p', { class: 'hint', style: { marginTop: '1rem' } }, 'Passwords are generated on your device with your browser’s cryptographic random number generator (crypto.getRandomValues). They are never sent, stored or logged by this site.'));
  gen();
};
