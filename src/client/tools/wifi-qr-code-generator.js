import { h, button, field, selectEl, statusBox, download } from '../ui.js';
import { wifiString } from '../../engines/utility/wifi.js';
export default async (root) => {
  const QR = (await import('qrcode')).default || (await import('qrcode'));
  const ssid = h('input', { type: 'text', maxLength: 32, autocomplete: 'off' }), pw = h('input', { type: 'password', autocomplete: 'off' }), sec = selectEl([['WPA', 'WPA / WPA2 / WPA3'], ['WEP', 'WEP (legacy)'], ['nopass', 'No password']], 'WPA'); const hidden = h('input', { type: 'checkbox' }); const show = h('input', { type: 'checkbox' });
  const canvas = h('canvas', { role: 'img', 'aria-label': 'WiFi QR code' }); const msg = statusBox(); let ok = false;
  async function render() { msg.clear(); pw.disabled = sec.value === 'nopass'; pw.type = show.checked ? 'text' : 'password'; try { const s = wifiString({ ssid: ssid.value, password: pw.value, security: sec.value, hidden: hidden.checked }); await QR.toCanvas(canvas, s, { errorCorrectionLevel: 'M', width: 320, margin: 2 }); canvas.style.maxWidth = '100%'; canvas.style.height = 'auto'; ok = true; } catch (e) { ok = false; canvas.getContext('2d').clearRect(0, 0, canvas.width, canvas.height); if (ssid.value || pw.value) msg.set('err', e.message); } }
  [ssid, pw, sec, hidden, show].forEach((e) => e.addEventListener('input', render));
  root.append(h('div', { class: 'cols-2' }, h('div', {}, field('Network name (SSID)', ssid), field('Security', sec), field('Password', pw), h('label', { class: 'check' }, show, 'Show password'), h('label', { class: 'check' }, hidden, 'Hidden network'), h('p', { class: 'hint' }, 'Everything is generated on your device. Anyone who sees the printed code can join your network, so only display it where you are comfortable sharing access.')), h('div', {}, h('div', { class: 'preview', style: { padding: '1rem', background: '#fff' } }, canvas), msg, h('div', { class: 'actions' }, button('Download PNG', () => ok && canvas.toBlob((b) => download(b, 'wifi-qr.png')), 'btn-primary'), button('Print', () => ok && window.print())))));
  render();
};
