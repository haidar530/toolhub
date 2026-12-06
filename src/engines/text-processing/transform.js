import { graphemes } from './counts.js';
const smallWords = new Set('a an and as at but by for if in nor of on or the to up via vs'.split(' '));
export const upper = (t) => t.toUpperCase();
export const lower = (t) => t.toLowerCase();
export function title(t) {
  let i = 0; const total = (t.match(/\p{L}[\p{L}\p{N}'’]*/gu) || []).length;
  return t.toLowerCase().replace(/\p{L}[\p{L}\p{N}'’]*/gu, (w) => { const first = i === 0, last = ++i === total; return !first && !last && smallWords.has(w) ? w : w[0].toUpperCase() + w.slice(1); });
}
export function sentence(t) { return t.toLowerCase().replace(/(^\s*\p{L})|([.!?]\s+\p{L})/gu, (m) => m.toUpperCase()); }
const splitWords = (t) => t.replace(/([\p{Ll}\p{N}])(\p{Lu})/gu, '$1 $2').split(/[^\p{L}\p{N}]+/u).filter(Boolean).map((w) => w.toLowerCase());
export const camel = (t) => splitWords(t).map((w, i) => (i ? w[0].toUpperCase() + w.slice(1) : w)).join('');
export const pascal = (t) => splitWords(t).map((w) => w[0].toUpperCase() + w.slice(1)).join('');
export const snake = (t) => splitWords(t).join('_');
export const kebab = (t) => splitWords(t).join('-');
export const constant = (t) => splitWords(t).join('_').toUpperCase();
export const alternating = (t) => { let i = 0; return [...t].map((c) => (/\p{L}/u.test(c) ? (i++ % 2 ? c.toUpperCase() : c.toLowerCase()) : c)).join(''); };
export const inverse = (t) => [...t].map((c) => (c === c.toUpperCase() ? c.toLowerCase() : c.toUpperCase())).join('');
export const CASES = { upper, lower, title, sentence, camel, pascal, snake, kebab, constant, alternating, inverse };
export function dedupeLines(text, { caseSensitive = true, trim = false, removeEmpty = false, sort = false } = {}) {
  const lines = text.split(/\r?\n/); const seen = new Set(); const out = []; let removed = 0;
  for (const raw of lines) {
    const line = trim ? raw.trim() : raw;
    if (removeEmpty && !line.trim()) { removed++; continue; }
    const key = caseSensitive ? line : line.toLowerCase();
    if (seen.has(key)) { removed++; continue; }
    seen.add(key); out.push(line);
  }
  if (sort) out.sort((a, b) => a.localeCompare(b));
  return { text: out.join('\n'), removed, kept: out.length };
}
export const reverseChars = (t) => graphemes(t).reverse().join('');
export const reverseWords = (t) => t.split(/(\s+)/).reverse().join('');
export const reverseEachWord = (t) => t.split(/(\s+)/).map((w) => (/\s/.test(w) ? w : reverseChars(w))).join('');
export const reverseLines = (t) => t.split(/\r?\n/).reverse().join('\n');
