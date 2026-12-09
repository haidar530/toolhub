// Tiny namespace-agnostic helpers over a parsed XML Document (browser DOMParser or jsdom).
export const kids = (el) => (el ? Array.from(el.children) : []);
export const kid = (el, name) => { if (!el) return null; for (const c of el.children) if (c.localName === name) return c; return null; };
export const kidsNamed = (el, name) => kids(el).filter((c) => c.localName === name);
/** attribute by local name, regardless of prefix (w:val, r:id, ...) */
export function attr(el, name) {
  if (!el) return undefined;
  const direct = el.getAttribute(name); if (direct != null) return direct;
  for (const a of el.attributes) { const ln = a.localName || a.name.split(':').pop(); if (ln === name) return a.value; }
  return undefined;
}
export const num = (el, name, scale = 1) => { const v = attr(el, name); if (v == null || v === '') return undefined; const n = Number(v); return Number.isFinite(n) ? n * scale : undefined; };
/** OOXML on/off toggle: <w:b/> true, w:val=0|false|off false */
export const onoff = (el) => { if (!el) return undefined; const v = attr(el, 'val'); return !(v === '0' || v === 'false' || v === 'off'); };
export function descendants(el, name, out = []) { for (const c of kids(el)) { if (c.localName === name) out.push(c); descendants(c, name, out); } return out; }

let parserOverride = null;
export const setXmlParser = (fn) => { parserOverride = fn; };
export function parseXml(text) {
  if (parserOverride) return parserOverride(text);
  const doc = new DOMParser().parseFromString(text, 'application/xml');
  if (doc.getElementsByTagName('parsererror').length) throw new Error('The document XML is damaged.');
  return doc;
}
