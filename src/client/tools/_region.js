// Visual rectangle selector over an image (percent coordinates). Mouse, touch and pen via pointer events.
import { h } from '../ui.js';

export function regionPicker({ onChange, init = { x: 25, y: 25, w: 50, h: 30 }, label = 'Selected region' } = {}) {
  let bmp = null, r = { ...init }, scale = 1;
  const cv = h('canvas', { 'aria-hidden': 'true' }), box = h('div', { class: 'crop-box', tabIndex: 0, role: 'group', 'aria-label': `${label}. Drag to move, drag the handles to resize, or use arrow keys (Shift for bigger steps).` });
  ['nw', 'n', 'ne', 'e', 'se', 's', 'sw', 'w'].forEach((c) => box.append(h('span', { class: `crop-handle ${c}`, 'data-h': c })));
  const stage = h('div', { class: 'crop-stage' }, cv, box), el = h('div', { class: 'crop-wrap', hidden: true }, stage);
  const apply = (fire = true) => { r.w = Math.max(1, Math.min(100, r.w)); r.h = Math.max(1, Math.min(100, r.h)); r.x = Math.max(0, Math.min(100 - r.w, r.x)); r.y = Math.max(0, Math.min(100 - r.h, r.y)); box.style.left = r.x + '%'; box.style.top = r.y + '%'; box.style.width = r.w + '%'; box.style.height = r.h + '%'; if (fire) onChange?.({ ...r }); };
  function layout() { if (!bmp) return; const maxW = Math.min((el.parentElement?.clientWidth || 700) - 4, 800), s = Math.min(1, maxW / bmp.width, Math.max(220, Math.min(420, innerHeight * 0.5)) / bmp.height); scale = s; cv.width = Math.round(bmp.width * s); cv.height = Math.round(bmp.height * s); cv.getContext('2d').drawImage(bmp, 0, 0, cv.width, cv.height); stage.style.width = cv.width + 'px'; stage.style.height = cv.height + 'px'; }
  let drag = null; const MIN = 2;
  box.addEventListener('pointerdown', (e) => { e.preventDefault(); box.setPointerCapture(e.pointerId); drag = { hnd: e.target.dataset?.h || null, sx: e.clientX, sy: e.clientY, o: { ...r } }; });
  box.addEventListener('pointermove', (e) => {
    if (!drag) return; const dx = (e.clientX - drag.sx) / cv.width * 100, dy = (e.clientY - drag.sy) / cv.height * 100, o = drag.o, k = drag.hnd;
    if (!k) { r.x = o.x + dx; r.y = o.y + dy; apply(); return; }
    let x1 = o.x, y1 = o.y, x2 = o.x + o.w, y2 = o.y + o.h; if (k.includes('w')) x1 = Math.min(x2 - MIN, Math.max(0, x1 + dx)); if (k.includes('e')) x2 = Math.max(x1 + MIN, Math.min(100, x2 + dx)); if (k.includes('n')) y1 = Math.min(y2 - MIN, Math.max(0, y1 + dy)); if (k.includes('s')) y2 = Math.max(y1 + MIN, Math.min(100, y2 + dy));
    r = { x: x1, y: y1, w: x2 - x1, h: y2 - y1 }; apply();
  });
  const end = () => { drag = null; }; box.addEventListener('pointerup', end); box.addEventListener('pointercancel', end);
  box.addEventListener('keydown', (e) => { const d = e.shiftKey ? 5 : 1, m = { ArrowLeft: [-d, 0], ArrowRight: [d, 0], ArrowUp: [0, -d], ArrowDown: [0, d] }[e.key]; if (m) { e.preventDefault(); r.x += m[0]; r.y += m[1]; apply(); } });
  window.addEventListener('resize', () => { if (bmp && !el.hidden) layout(); });
  return {
    el, get rect() { return { ...r }; },
    setBitmap(b) { bmp = b; layout(); apply(false); },
    set(next) { r = { ...r, ...next }; apply(false); },
    show(v) { el.hidden = !v; if (v) { layout(); apply(false); } },
  };
}
