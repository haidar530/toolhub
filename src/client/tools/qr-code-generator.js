import { h, button, field, selectEl, statusBox, download, seg } from '../ui.js';
import { contrast, parseHex } from '../../engines/design/color.js';
export const emptyErr = (m) => Object.assign(new Error(m), { empty: true });
export const qrPayload = (type, v) => {
  const t = (x) => (x || '').trim();
  switch (type) {
    case 'url': { const u = t(v.url); if (!u) throw emptyErr('Enter a link or text to create a QR code.'); return u; }
    case 'text': if (!t(v.text)) throw emptyErr('Enter some text to create a QR code.'); return v.text;
    case 'email': { if (!t(v.to)) throw emptyErr('Enter an email address to create a QR code.'); if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(t(v.to))) throw new Error('Enter a valid email address'); const q = [v.subject && `subject=${encodeURIComponent(v.subject)}`, v.body && `body=${encodeURIComponent(v.body)}`].filter(Boolean).join('&'); return `mailto:${t(v.to)}${q ? '?' + q : ''}`; }
    case 'phone': { if (!t(v.phone)) throw emptyErr('Enter a phone number to create a QR code.'); if (!/^\+?[\d\s().-]{5,20}$/.test(t(v.phone))) throw new Error('Enter a valid phone number'); return `tel:${t(v.phone).replace(/[\s().-]/g, '')}`; }
    case 'sms': { if (!t(v.phone)) throw emptyErr('Enter a phone number to create a QR code.'); if (!/^\+?[\d\s().-]{5,20}$/.test(t(v.phone))) throw new Error('Enter a valid phone number'); return `SMSTO:${t(v.phone).replace(/[\s().-]/g, '')}:${v.text || ''}`; }
    case 'vcard': { if (!t(v.name)) throw emptyErr('Enter a name to create a QR code.'); const e = (s) => String(s || '').replace(/([,;\\])/g, '\\$1').replace(/\n/g, '\\n'); return ['BEGIN:VCARD', 'VERSION:3.0', `FN:${e(v.name)}`, v.org && `ORG:${e(v.org)}`, v.phone && `TEL:${e(v.phone)}`, v.email && `EMAIL:${e(v.email)}`, v.site && `URL:${e(v.site)}`, 'END:VCARD'].filter(Boolean).join('\n'); }
    default: throw new Error('Unknown type');
  }
};
export default async (root) => {
  const QR = (await import('qrcode')).default || (await import('qrcode'));
  let type = 'url'; const f = {}; const inputs = h('div'); const msg = statusBox(); const canvas = h('canvas', { 'aria-label': 'QR code preview', role: 'img' }); const info = h('p', { class: 'hint', 'aria-live': 'polite' });
  const fields = { url: [['url', 'Link or text', 'https://example.com']], text: [['text', 'Text', '', 'area']], email: [['to', 'To', ''], ['subject', 'Subject (optional)', ''], ['body', 'Message (optional)', '', 'area']], phone: [['phone', 'Phone number', '+1 555 123 4567']], sms: [['phone', 'Phone number', ''], ['text', 'Message (optional)', '', 'area']], vcard: [['name', 'Full name', ''], ['org', 'Organization', ''], ['phone', 'Phone', ''], ['email', 'Email', ''], ['site', 'Website', '']] };
  const ec = selectEl([['L', 'Low (7%)'], ['M', 'Medium (15%)'], ['Q', 'Quartile (25%)'], ['H', 'High (30%)']], 'M'); const size = h('input', { type: 'range', min: 128, max: 1024, step: 32, value: 320, 'aria-label': 'Size in pixels' }); const sizeL = h('span', {}, '320 px');
  const fg = h('input', { type: 'color', value: '#000000' }), bg = h('input', { type: 'color', value: '#ffffff' });
  function build() { inputs.replaceChildren(...fields[type].map(([k, label, ph, kind]) => { f[k] = kind === 'area' ? h('textarea', { placeholder: ph, style: { minHeight: '80px' } }) : h('input', { type: 'text', placeholder: ph }); f[k].addEventListener('input', render); return field(label, f[k]); })); render(); }
  let last = '';
  async function render() {
    msg.clear(); info.textContent = '';
    try {
      const data = qrPayload(type, Object.fromEntries(Object.entries(f).map(([k, e]) => [k, e.value]))); last = data;
      if (new TextEncoder().encode(data).length > 2300) throw new Error('That is too much data for a QR code. Shorten the text.');
      if (contrast(parseHex(fg.value), parseHex(bg.value)) < 3) msg.set('warn', 'Low contrast between the colors may make the code hard to scan. Dark on light works best.');
      await QR.toCanvas(canvas, data, { errorCorrectionLevel: ec.value, width: Number(size.value), margin: 2, color: { dark: fg.value, light: bg.value } }); canvas.style.maxWidth = '100%'; canvas.style.height = 'auto';
      info.textContent = `${new TextEncoder().encode(data).length} bytes encoded. Test the code with your phone before printing or publishing.`;
    } catch (e) { const c = canvas.getContext('2d'); c.clearRect(0, 0, canvas.width, canvas.height); last = ''; if (e.empty) info.textContent = e.message; else msg.set('err', e.message); }
  }
  const typeSel = seg([['url', 'Link'], ['text', 'Text'], ['email', 'Email'], ['phone', 'Phone'], ['sms', 'SMS'], ['vcard', 'Contact']], 'url', (v) => { type = v; build(); }, 'Content type');
  size.addEventListener('input', () => { sizeL.textContent = size.value + ' px'; render(); }); [ec, fg, bg].forEach((e) => e.addEventListener('input', render));
  const png = () => { if (!last) return; canvas.toBlob((b) => download(b, 'qr-code.png'), 'image/png'); };
  const svg = async () => { if (!last) return; const s = await QR.toString(last, { type: 'svg', errorCorrectionLevel: ec.value, margin: 2, color: { dark: fg.value, light: bg.value } }); download(new Blob([s], { type: 'image/svg+xml' }), 'qr-code.svg'); };
  root.append(h('div', { class: 'cols-2' }, h('div', {}, h('div', { style: { marginBottom: '1rem', overflowX: 'auto' } }, typeSel), inputs, h('div', { class: 'row' }, field('Error correction', ec, 'Higher levels survive damage but make denser codes.'), field('Size', h('div', {}, size, sizeL))), h('div', { class: 'row' }, field('Foreground', fg), field('Background', bg))), h('div', {}, h('div', { class: 'preview', style: { padding: '1rem', background: '#fff' } }, canvas), info, msg, h('div', { class: 'actions' }, button('Download PNG', png, 'btn-primary'), button('Download SVG', svg)))));
  build();
};
