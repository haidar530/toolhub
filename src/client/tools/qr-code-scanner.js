import { h, button, copyButton, statusBox, dropzone } from '../ui.js';
export default async (root) => {
  const jsQR = (await import('jsqr')).default; const msg = statusBox(); const out = h('div', { 'aria-live': 'polite' });
  let stream = null, raf = 0; const video = h('video', { playsInline: true, muted: true, style: { width: '100%', maxHeight: '360px', background: '#000', borderRadius: '12px', display: 'none' }, 'aria-label': 'Camera preview' });
  function show(text) {
    out.replaceChildren(h('div', { class: 'status ok' }, h('span', {}, h('strong', {}, 'QR code found: '))), h('div', { class: 'result-box', style: { marginTop: '.5rem' } }, text));
    const row = h('div', { class: 'actions' }, copyButton(() => text));
    if (/^https?:\/\//i.test(text)) row.append(h('a', { class: 'btn btn-secondary', href: text, target: '_blank', rel: 'noopener noreferrer nofollow' }, 'Open link (check it first)'));
    out.append(row, h('p', { class: 'hint' }, 'Only open links you trust. The code is shown as text and never opened automatically.'));
  }
  function decode(img, w, hh) { const c = document.createElement('canvas'); c.width = w; c.height = hh; const ctx = c.getContext('2d', { willReadFrequently: true }); ctx.drawImage(img, 0, 0); const d = ctx.getImageData(0, 0, w, hh); return jsQR(d.data, w, hh, { inversionAttempts: 'attemptBoth' }); }
  const dz = dropzone({ accept: 'image/*', title: 'Drop an image with a QR code, or click to choose', hint: 'PNG, JPG, WebP, GIF or BMP', maxBytes: 20 * 1048576, onFiles: async ([file]) => {
    msg.clear(); out.replaceChildren();
    try { const bmp = await createImageBitmap(file); const max = 2000; const s = Math.min(1, max / Math.max(bmp.width, bmp.height)); const c = document.createElement('canvas'); c.width = Math.round(bmp.width * s); c.height = Math.round(bmp.height * s); c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height); bmp.close?.(); const r = decode(c, c.width, c.height); if (r) show(r.data); else msg.set('warn', 'No QR code was found in this image. Try a sharper, closer image with the whole code visible.'); }
    catch { msg.set('err', 'This file could not be read as an image.'); } } });
  const camBtn = button('Start camera', toggleCam, 'btn-secondary');
  async function toggleCam() { if (stream) return stop(); msg.clear(); if (!navigator.mediaDevices?.getUserMedia) { msg.set('err', 'Camera access is not available in this browser or the page is not served over HTTPS.'); return; }
    try { stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } }); } catch (e) { msg.set('err', e.name === 'NotAllowedError' ? 'Camera permission was denied. Allow camera access in your browser’s site settings to scan.' : 'No usable camera was found.'); return; }
    video.srcObject = stream; video.style.display = 'block'; await video.play(); camBtn.textContent = 'Stop camera'; const c = document.createElement('canvas'); const ctx = c.getContext('2d', { willReadFrequently: true });
    const tick = () => { if (!stream) return; if (video.readyState >= 2 && video.videoWidth) { c.width = video.videoWidth; c.height = video.videoHeight; ctx.drawImage(video, 0, 0); const r = jsQR(ctx.getImageData(0, 0, c.width, c.height).data, c.width, c.height); if (r) { show(r.data); stop(); return; } } raf = requestAnimationFrame(tick); }; tick(); }
  function stop() { cancelAnimationFrame(raf); stream?.getTracks().forEach((t) => t.stop()); stream = null; video.srcObject = null; video.style.display = 'none'; camBtn.textContent = 'Start camera'; }
  window.addEventListener('pagehide', stop);
  root.append(dz, h('p', { class: 'muted', style: { textAlign: 'center', margin: '1rem 0' } }, '— or —'), h('div', { class: 'actions', style: { justifyContent: 'center' } }, camBtn), video, h('p', { class: 'hint', style: { textAlign: 'center' } }, 'The camera is only requested when you press Start camera. Video stays on your device.'), msg, out);
};
