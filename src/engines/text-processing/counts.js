// Unicode-aware counting. Counting rules are documented on the tool pages.
const seg = (g) => (typeof Intl !== 'undefined' && Intl.Segmenter ? new Intl.Segmenter('en', { granularity: g }) : null);
const wordSeg = seg('word'), graphSeg = seg('grapheme'), sentSeg = seg('sentence');
export function words(text) {
  if (!text.trim()) return [];
  if (wordSeg) return [...wordSeg.segment(text)].filter((s) => s.isWordLike).map((s) => s.segment);
  return text.match(/[\p{L}\p{N}][\p{L}\p{N}'’-]*/gu) || [];
}
export const graphemes = (text) => (graphSeg ? [...graphSeg.segment(text)].map((s) => s.segment) : [...text]);
export function sentences(text) {
  if (!text.trim()) return 0;
  if (sentSeg) return [...sentSeg.segment(text)].filter((s) => s.segment.trim()).length;
  return (text.match(/[^.!?]+[.!?]+|[^.!?]+$/g) || []).length;
}
export const paragraphs = (text) => text.split(/\n\s*\n/).filter((p) => p.trim()).length;
export function stats(text) {
  const w = words(text);
  const chars = graphemes(text);
  return {
    words: w.length, characters: chars.length, charactersNoSpaces: chars.filter((c) => !/^\s+$/u.test(c)).length,
    sentences: sentences(text), paragraphs: paragraphs(text), lines: text ? text.split(/\r?\n/).length : 0,
    uniqueWords: new Set(w.map((x) => x.toLowerCase())).size, bytes: new TextEncoder().encode(text).length,
    avgWordLength: w.length ? w.reduce((s, x) => s + graphemes(x).length, 0) / w.length : 0,
  };
}
export function readingTime(wordCount, wpm = 238) { const m = wordCount / wpm; return { minutes: m, seconds: Math.round(m * 60) }; }
export function formatDuration(totalSeconds) { const s = Math.round(totalSeconds); if (s < 60) return `${s} sec`; const m = Math.floor(s / 60), r = s % 60; return r ? `${m} min ${r} sec` : `${m} min`; }
export function limitStatus(count, limit) { return { remaining: limit - count, over: count > limit }; }
