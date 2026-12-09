// Original vs. result viewer used by the image tools: side-by-side panes (stack on phones) plus an optional
// "slide to compare" mode with a draggable divider that is also keyboard accessible (native range input).
import { h, seg } from '../ui.js';

export const fmtKind = (kind, mime) => String(kind || (mime || '').replace('image/', '') || 'image').replace('jpeg', 'jpg').replace('svg+xml', 'svg').toUpperCase();
export const dims = (w, hh) => (w && hh ? `${w} × ${hh} px` : '');

/**
 * opts: { beforeUrl, afterUrl, beforeLabel='Original', afterLabel='Result', beforeInfo, afterInfo, slide=true, beforeSize:{w,h}, afterSize:{w,h}, alt }
 * Returns the root element. The images are fitted (never cropped, never scrolled) into a pane no taller than ~60% of the viewport.
 */
export function compareView(o) {
  const { beforeUrl, afterUrl, beforeLabel = 'Original', afterLabel = 'Result', beforeInfo = '', afterInfo = '', alt = 'image' } = o;
  const pane = (label, url, info, altText) => h('figure', { class: 'cmp-pane' }, h('figcaption', {}, h('strong', {}, label), info ? h('span', { class: 'hint' }, info) : null), url ? h('div', { class: 'cmp-img checker' }, h('img', { src: url, alt: altText, decoding: 'async' })) : h('div', { class: 'cmp-img checker cmp-empty' }, 'No preview'));
  const side = h('div', { class: 'cmp-side' }, pane(beforeLabel, beforeUrl, beforeInfo, `${beforeLabel} ${alt}`), pane(afterLabel, afterUrl, afterInfo, `${afterLabel} ${alt}`));
  const root = h('div', { class: 'cmp' }, side);
  const same = o.beforeSize && o.afterSize && o.beforeUrl && o.afterUrl && Math.abs(o.beforeSize.w / o.beforeSize.h - o.afterSize.w / o.afterSize.h) < 0.01;
  if (o.slide !== false && same) {
    const ar = o.afterSize.w / o.afterSize.h;
    const range = h('input', { type: 'range', min: 0, max: 100, value: 50, 'aria-label': `Comparison position: ${beforeLabel} on the left, ${afterLabel} on the right`, 'data-enhanced': '1', class: 'cmp-range' });
    const imgB = h('img', { src: beforeUrl, alt: `${beforeLabel} ${alt}`, decoding: 'async' }), imgA = h('img', { src: afterUrl, alt: `${afterLabel} ${alt}`, decoding: 'async' });
    const clip = h('div', { class: 'cmp-clip' }, imgB), bar = h('div', { class: 'cmp-bar', 'aria-hidden': 'true' }, h('span', {}, '⇆'));
    const stage = h('div', { class: 'cmp-stage checker', style: { aspectRatio: String(ar) } }, imgA, clip, bar, h('span', { class: 'cmp-tag l' }, beforeLabel), h('span', { class: 'cmp-tag r' }, afterLabel));
    const set = () => { const v = Number(range.value); clip.style.clipPath = `inset(0 ${100 - v}% 0 0)`; bar.style.left = `${v}%`; };
    range.addEventListener('input', set); set();
    let drag = false; const at = (e) => { const r = stage.getBoundingClientRect(); range.value = Math.max(0, Math.min(100, ((e.clientX - r.left) / r.width) * 100)); set(); };
    stage.addEventListener('pointerdown', (e) => { drag = true; stage.setPointerCapture?.(e.pointerId); at(e); }); stage.addEventListener('pointermove', (e) => { if (drag) at(e); }); ['pointerup', 'pointercancel'].forEach((t) => stage.addEventListener(t, () => { drag = false; }));
    const slideBox = h('div', { class: 'cmp-slide', hidden: true }, stage, range);
    const mode = seg([['side', 'Side by side'], ['slide', 'Slide to compare']], 'side', (v) => { side.hidden = v !== 'side'; slideBox.hidden = v !== 'slide'; }, 'Comparison view');
    root.prepend(mode); root.append(slideBox);
  }
  return root;
}
