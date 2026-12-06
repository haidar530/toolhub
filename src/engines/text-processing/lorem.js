const WORDS = 'lorem ipsum dolor sit amet consectetur adipiscing elit sed do eiusmod tempor incididunt ut labore et dolore magna aliqua enim ad minim veniam quis nostrud exercitation ullamco laboris nisi aliquip ex ea commodo consequat duis aute irure in reprehenderit voluptate velit esse cillum eu fugiat nulla pariatur excepteur sint occaecat cupidatat non proident sunt culpa qui officia deserunt mollit anim id est laborum'.split(' ');
// Deterministic pseudo-random generator so output is reproducible (not security sensitive).
function rng(seed) { let s = seed >>> 0 || 1; return () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296); }
export function lorem({ unit = 'paragraphs', count = 3, startWithLorem = true, seed = 7 } = {}) {
  count = Math.max(1, Math.min(Math.floor(count), unit === 'words' ? 5000 : 200)); const r = rng(seed);
  const word = () => WORDS[Math.floor(r() * WORDS.length)];
  const sentence = (first) => { const n = 6 + Math.floor(r() * 10); const w = Array.from({ length: n }, word); if (first) w.splice(0, 5, 'lorem', 'ipsum', 'dolor', 'sit', 'amet'); const s = w.join(' '); return s[0].toUpperCase() + s.slice(1) + '.'; };
  const paragraph = (first) => Array.from({ length: 3 + Math.floor(r() * 4) }, (_, i) => sentence(first && i === 0)).join(' ');
  if (unit === 'words') { const w = Array.from({ length: count }, word); if (startWithLorem) for (let i = 0; i < Math.min(5, count); i++) w[i] = WORDS[i]; return w.join(' '); }
  if (unit === 'sentences') return Array.from({ length: count }, (_, i) => sentence(startWithLorem && i === 0)).join(' ');
  return Array.from({ length: count }, (_, i) => paragraph(startWithLorem && i === 0)).join('\n\n');
}
