import { h, field, selectEl, numberInput, button, download, dropzone, statusBox, baseName, fmtBytes } from '../ui.js';
import { fmtKind, dims } from './_compare.js';
import { decodeImage, makeCanvas, canvasBlob } from './_img.js';
import { clampRect, centeredCrop } from '../../engines/image-processing/geometry.js';

const ASPECTS = [['free', 'Free'], ['1', '1:1 square'], ['1.3333333', '4:3'], ['0.75', '3:4'], ['1.7777778', '16:9'], ['0.5625', '9:16'], ['1.5', '3:2'], ['0.6666667', '2:3'], ['custom', 'Custom ratio…']];

/** Interactive crop tool. circle=true: square crop exported as a circle on transparent PNG. */
export function cropTool(root, { circle = false } = {}) {
  const msg = statusBox(); let bmp = null, file = null, rect = null, scale = 1;
  const stage = h('div', { class: 'crop-stage', hidden: true }), cv = h('canvas', { 'aria-label': 'Image preview with crop area' }), box = h('div', { class: 'crop-box', tabIndex: 0, role: 'group', 'aria-label': 'Crop area. Drag to move, or use the numeric fields below.' });
  ['nw', 'n', 'ne', 'e', 'se', 's', 'sw', 'w'].forEach((c) => box.append(h('span', { class: `crop-handle ${c}`, 'data-h': c })));
  if (circle) box.classList.add('round');
  stage.append(cv, box);
  const aspect = selectEl(circle ? [['1', '1:1 circle']] : ASPECTS, circle ? '1' : 'free'), cr1 = numberInput(16, { min: 1 }), cr2 = numberInput(9, { min: 1 }); cr1.setAttribute('aria-label', 'Custom ratio width'); cr2.setAttribute('aria-label', 'Custom ratio height');
  const custom = h('div', { class: 'row', hidden: true }, field('Ratio width', cr1), field('Ratio height', cr2));
  const nx = numberInput('', { min: 0, step: 1 }), ny = numberInput('', { min: 0, step: 1 }), nw = numberInput('', { min: 1, step: 1 }), nh = numberInput('', { min: 1, step: 1 });
  nx.setAttribute('aria-label', 'Crop left in pixels'); ny.setAttribute('aria-label', 'Crop top in pixels'); nw.setAttribute('aria-label', 'Crop width in pixels'); nh.setAttribute('aria-label', 'Crop height in pixels');
  const fmt = selectEl(circle ? [['png', 'PNG (transparent corners)'], ['webp', 'WebP (transparent corners)']] : [['same', 'Same as original'], ['png', 'PNG'], ['jpg', 'JPG'], ['webp', 'WebP']], circle ? 'png' : 'same');
  const info = h('p', { class: 'hint', 'aria-live': 'polite' }), ui = h('div', { hidden: true }), fileInfo = h('p', { class: 'hint fname-line' });
  const pv = h('canvas', { class: 'crop-pv', 'aria-label': circle ? 'Circle crop output preview' : 'Cropped output preview' }), pvCap = h('p', { class: 'hint' });
  let raf = 0; const drawPreview = () => { raf = 0; if (!bmp || !rect) return; const s = Math.min(1, 260 / Math.max(rect.width, rect.height)), w = Math.max(1, Math.round(rect.width * s)), hh = Math.max(1, Math.round(rect.height * s)); pv.width = w; pv.height = hh; const g = pv.getContext('2d'); if (circle) { g.beginPath(); g.ellipse(w / 2, hh / 2, w / 2, hh / 2, 0, 0, Math.PI * 2); g.clip(); } g.imageSmoothingQuality = 'high'; g.drawImage(bmp, rect.x, rect.y, rect.width, rect.height, 0, 0, w, hh); pvCap.textContent = `Output: ${rect.width} × ${rect.height} px${circle ? ' (corners outside the circle are transparent)' : ''}`; };
  const ratio = () => aspect.value === 'free' ? 0 : aspect.value === 'custom' ? (Number(cr1.value) / Number(cr2.value) || 0) : Number(aspect.value);

  function sync(fromFields = false) {
    rect = clampRect(rect, bmp.width, bmp.height);
    box.style.left = `${rect.x * scale}px`; box.style.top = `${rect.y * scale}px`; box.style.width = `${rect.width * scale}px`; box.style.height = `${rect.height * scale}px`;
    if (!fromFields) { nx.value = rect.x; ny.value = rect.y; nw.value = rect.width; nh.value = rect.height; }
    if (!raf) raf = requestAnimationFrame(drawPreview);
    info.textContent = `Selected area: ${rect.width} × ${rect.height} px, starting at ${rect.x}, ${rect.y} (image is ${bmp.width} × ${bmp.height} px).`;
  }
  function resetCrop() { const r = ratio(), c = r ? centeredCrop(bmp.width, bmp.height, r) : { x: 0, y: 0, width: bmp.width, height: bmp.height }; rect = r ? { ...c, width: Math.round(c.width * 0.8), height: Math.round(c.height * 0.8), x: Math.round(c.x + c.width * 0.1), y: Math.round(c.y + c.height * 0.1) } : { x: Math.round(bmp.width * 0.1), y: Math.round(bmp.height * 0.1), width: Math.round(bmp.width * 0.8), height: Math.round(bmp.height * 0.8) }; sync(); }
  function applyAspect() { const r = ratio(); if (!r) return sync(); const c = centeredCrop(bmp.width, bmp.height, r), keepW = Math.min(rect.width, c.width); let w = keepW, hh = Math.round(w / r); if (hh > bmp.height) { hh = bmp.height; w = Math.round(hh * r); } rect = { x: Math.min(rect.x, bmp.width - w), y: Math.min(rect.y, bmp.height - hh), width: w, height: hh }; sync(); }
  function layout() { const maxW = Math.min((stage.parentElement.clientWidth || 700) - 4, 900), s = Math.min(1, maxW / bmp.width, Math.max(240, Math.min(520, innerHeight * 0.6)) / bmp.height); scale = s; cv.width = Math.round(bmp.width * s); cv.height = Math.round(bmp.height * s); cv.getContext('2d').drawImage(bmp, 0, 0, cv.width, cv.height); stage.style.width = `${cv.width}px`; stage.style.height = `${cv.height}px`; }

  let drag = null;
  box.addEventListener('pointerdown', (e) => { e.preventDefault(); box.setPointerCapture(e.pointerId); const hnd = e.target.dataset?.h || null; drag = { hnd, sx: e.clientX, sy: e.clientY, r: { ...rect } }; });
  box.addEventListener('pointermove', (e) => {
    if (!drag) return; const dx = (e.clientX - drag.sx) / scale, dy = (e.clientY - drag.sy) / scale, o = drag.r, r = ratio();
    if (!drag.hnd) rect = { ...o, x: Math.round(Math.min(Math.max(0, o.x + dx), bmp.width - o.width)), y: Math.round(Math.min(Math.max(0, o.y + dy), bmp.height - o.height)) };
    else {
      const hn = drag.hnd, W = hn.includes('w'), E = hn.includes('e'), N = hn.includes('n'), S = hn.includes('s');
      let x1 = o.x, y1 = o.y, x2 = o.x + o.width, y2 = o.y + o.height; if (W) x1 += dx; if (E) x2 += dx; if (N) y1 += dy; if (S) y2 += dy;
      let w = Math.max(8, x2 - x1), hh = Math.max(8, y2 - y1); if (r) { if ((N || S) && !(W || E)) w = hh * r; else hh = w / r; }
      const ax = W ? o.x + o.width : o.x, ay = N ? o.y + o.height : o.y; let nx0 = W ? ax - w : ax, ny0 = N ? ay - hh : ay;
      if (nx0 < 0) { w += nx0; nx0 = 0; if (r) hh = w / r; } if (ny0 < 0) { hh += ny0; ny0 = 0; if (r) w = hh * r; } if (nx0 + w > bmp.width) { w = bmp.width - nx0; if (r) hh = w / r; } if (ny0 + hh > bmp.height) { hh = bmp.height - ny0; if (r) w = hh * r; }
      rect = { x: Math.round(nx0), y: Math.round(ny0), width: Math.round(w), height: Math.round(hh) };
    }
    sync();
  });
  const end = () => { drag = null; }; box.addEventListener('pointerup', end); box.addEventListener('pointercancel', end);
  box.addEventListener('keydown', (e) => { const d = e.shiftKey ? 10 : 1, m = { ArrowLeft: [-d, 0], ArrowRight: [d, 0], ArrowUp: [0, -d], ArrowDown: [0, d] }[e.key]; if (m) { e.preventDefault(); rect = { ...rect, x: rect.x + m[0], y: rect.y + m[1] }; sync(); } });

  aspect.addEventListener('input', () => { custom.hidden = aspect.value !== 'custom'; applyAspect(); }); [cr1, cr2].forEach((e) => e.addEventListener('input', applyAspect));
  [nx, ny, nw, nh].forEach((e) => e.addEventListener('input', () => { const r = ratio(); let w = Number(nw.value) || 1, hh = Number(nh.value) || 1; if (r && e === nw) hh = Math.round(w / r); if (r && e === nh) w = Math.round(hh * r); const x0 = Math.max(0, Number(nx.value) || 0), y0 = Math.max(0, Number(ny.value) || 0); if (r) { w = Math.min(w, bmp.width - x0, (bmp.height - y0) * r); hh = Math.round(w / r); w = Math.round(w); } rect = { x: x0, y: y0, width: w, height: hh }; sync(); if (r) { nw.value = rect.width; nh.value = rect.height; } }));

  async function exportIt() {
    msg.clear(); try {
      const type = fmt.value === 'same' ? (file.type === 'image/jpeg' ? 'jpg' : file.type === 'image/webp' ? 'webp' : 'png') : fmt.value, mime = { jpg: 'image/jpeg', png: 'image/png', webp: 'image/webp' }[type], ext = type;
      let w = rect.width, hh = rect.height; const c = makeCanvas(w, hh), g = c.getContext('2d'); if (type === 'jpg') { g.fillStyle = '#fff'; g.fillRect(0, 0, w, hh); }
      if (circle) { g.beginPath(); g.ellipse(w / 2, hh / 2, w / 2, hh / 2, 0, 0, Math.PI * 2); g.closePath(); g.clip(); }
      g.imageSmoothingQuality = 'high'; g.drawImage(bmp, rect.x, rect.y, rect.width, rect.height, 0, 0, w, hh);
      const blob = await canvasBlob(c, mime, type === 'png' ? undefined : 0.92); download(blob, `${baseName(file.name)}-${circle ? 'circle' : 'cropped'}.${ext}`); msg.set('ok', `Saved ${w}×${hh}px (${fmtBytes(blob.size)}).`);
    } catch (e) { msg.set('err', e.message); }
  }

  const dz = dropzone({ accept: 'image/*', title: 'Drop an image here or click to choose', hint: 'JPG, PNG, WebP, GIF, BMP or AVIF · processed on your device', maxBytes: 60 * 1048576, onFiles: async ([f]) => {
    msg.clear(); try { const { bitmap, kind } = await decodeImage(f); bmp?.close?.(); bmp = bitmap; file = f; fileInfo.textContent = `${f.name} · ${fmtKind(kind)} · ${dims(bitmap.width, bitmap.height)} · ${fmtBytes(f.size)}`; fileInfo.title = f.name; } catch (e) { msg.set('err', e.message); return; }
    stage.hidden = false; ui.hidden = false; layout(); const r = ratio() || (circle ? 1 : 0), c = r ? centeredCrop(bmp.width, bmp.height, r) : { x: 0, y: 0, width: bmp.width, height: bmp.height };
    rect = r ? { ...c, width: Math.round(c.width * 0.8), height: Math.round(c.height * 0.8), x: Math.round(c.x + c.width * 0.1), y: Math.round(c.y + c.height * 0.1) } : { x: Math.round(bmp.width * 0.1), y: Math.round(bmp.height * 0.1), width: Math.round(bmp.width * 0.8), height: Math.round(bmp.height * 0.8) }; sync();
  } });
  ui.append(h('div', { class: 'row' }, field('Aspect ratio', aspect), field('Output format', fmt)), custom, h('div', { class: 'row' }, field('Left (px)', nx), field('Top (px)', ny), field('Width (px)', nw), field('Height (px)', nh)), info, h('div', { class: 'actions' }, button(circle ? 'Download circle crop' : 'Crop and download', exportIt, 'btn-primary'), button('Reset crop', () => resetCrop(), 'btn-secondary'), button('Choose another image', () => dz.zone.click(), 'btn-secondary')), h('div', { class: 'crop-out' }, h('strong', {}, 'Output preview'), h('div', { class: 'checker crop-pvbox' }, pv), pvCap));
  root.append(dz, h('div', { style: { height: '1rem' } }), msg, fileInfo, h('div', { class: 'crop-wrap' }, stage), ui, h('p', { class: 'hint', style: { marginTop: '1rem' } }, 'Drag the box to move it and the corner handles to resize. You can also type exact numbers or use the arrow keys (hold Shift for bigger steps). Your image stays on your device.'));
  window.addEventListener('resize', () => { if (bmp) { layout(); sync(true); } });
}
