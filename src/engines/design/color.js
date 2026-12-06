export function parseHex(s) {
  s = String(s).trim().replace(/^#/, '');
  if (/^[0-9a-f]{3}$/i.test(s)) s = [...s].map((c) => c + c).join('');
  if (/^[0-9a-f]{4}$/i.test(s)) s = [...s].map((c) => c + c).join('');
  if (!/^([0-9a-f]{6}|[0-9a-f]{8})$/i.test(s)) throw new Error('Enter a valid HEX color such as #2563EB or #fff');
  const n = (i) => parseInt(s.slice(i, i + 2), 16);
  return { r: n(0), g: n(2), b: n(4), a: s.length === 8 ? Math.round((n(6) / 255) * 100) / 100 : 1 };
}
const byte = (v, name) => { const n = Number(v); if (!Number.isInteger(n) || n < 0 || n > 255) throw new Error(`${name} must be a whole number from 0 to 255`); return n; };
export function rgbToHex(r, g, b) { return '#' + [byte(r, 'Red'), byte(g, 'Green'), byte(b, 'Blue')].map((x) => x.toString(16).padStart(2, '0')).join('').toUpperCase(); }
export function rgbToHsl(r, g, b) {
  r /= 255; g /= 255; b /= 255; const max = Math.max(r, g, b), min = Math.min(r, g, b); let h = 0, s = 0; const l = (max + min) / 2;
  if (max !== min) { const d = max - min; s = l > 0.5 ? d / (2 - max - min) : d / (max + min); h = max === r ? (g - b) / d + (g < b ? 6 : 0) : max === g ? (b - r) / d + 2 : (r - g) / d + 4; h *= 60; }
  return { h: Math.round(h * 10) / 10, s: Math.round(s * 1000) / 10, l: Math.round(l * 1000) / 10 };
}
export function hslToRgb(h, s, l) {
  h = ((h % 360) + 360) % 360; s /= 100; l /= 100; const k = (n) => (n + h / 30) % 12; const a = s * Math.min(l, 1 - l); const f = (n) => l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)));
  return { r: Math.round(f(0) * 255), g: Math.round(f(8) * 255), b: Math.round(f(4) * 255) };
}
export const hslToHex = (h, s, l) => { const { r, g, b } = hslToRgb(h, s, l); return rgbToHex(r, g, b); };
export const hexToHsl = (hex) => { const { r, g, b } = parseHex(hex); return rgbToHsl(r, g, b); };
export function luminance({ r, g, b }) { const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }; return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b); }
export function contrast(a, b) { const [x, y] = [luminance(a), luminance(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); }
export const readableText = (hex) => (contrast(parseHex(hex), { r: 255, g: 255, b: 255 }) >= contrast(parseHex(hex), { r: 0, g: 0, b: 0 }) ? '#FFFFFF' : '#000000');
export function harmony(hex, type) {
  const { h, s, l } = hexToHsl(hex); const rot = (d) => hslToHex(h + d, s, l);
  switch (type) {
    case 'complementary': return [hex.toUpperCase(), rot(180)];
    case 'analogous': return [rot(-30), hex.toUpperCase(), rot(30)];
    case 'triadic': return [hex.toUpperCase(), rot(120), rot(240)];
    case 'tetradic': return [hex.toUpperCase(), rot(90), rot(180), rot(270)];
    case 'split': return [hex.toUpperCase(), rot(150), rot(210)];
    case 'monochromatic': return [15, 30, 45, 60, 75, 90].map((v, i) => hslToHex(h, s, Math.max(8, Math.min(92, v - 5 + (l > 50 ? 0 : 5)) )));
    default: throw new Error('Unknown harmony');
  }
}
export function gradientCss({ type = 'linear', angle = 90, stops, shape = 'circle' }) {
  if (stops.length < 2) throw new Error('A gradient needs at least two colors');
  const s = stops.map((x) => `${x.color} ${Math.round(x.pos)}%`).join(', ');
  const g = type === 'radial' ? `radial-gradient(${shape}, ${s})` : type === 'conic' ? `conic-gradient(from ${angle}deg, ${s})` : `linear-gradient(${angle}deg, ${s})`;
  return { value: g, css: `background: ${stops[0].color};\nbackground: ${g};` };
}
/** Median-cut-lite palette extraction from RGBA pixel data. */
export function extractPalette(data, count = 6, step = 4) {
  const buckets = new Map();
  for (let i = 0; i < data.length; i += 4 * step) { if (data[i + 3] < 128) continue; const k = ((data[i] >> 4) << 8) | ((data[i + 1] >> 4) << 4) | (data[i + 2] >> 4); const b = buckets.get(k) || { n: 0, r: 0, g: 0, b: 0 }; b.n++; b.r += data[i]; b.g += data[i + 1]; b.b += data[i + 2]; buckets.set(k, b); }
  const all = [...buckets.values()].sort((a, b) => b.n - a.n).map((b) => ({ r: Math.round(b.r / b.n), g: Math.round(b.g / b.n), b: Math.round(b.b / b.n), n: b.n }));
  const out = []; for (const c of all) { if (out.every((o) => Math.hypot(o.r - c.r, o.g - c.g, o.b - c.b) > 40)) out.push(c); if (out.length >= count) break; }
  return out.map((c) => rgbToHex(c.r, c.g, c.b));
}
