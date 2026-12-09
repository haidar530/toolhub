export const PASSAGES = [
  'The quick brown fox jumps over the lazy dog while the morning sun climbs slowly above the quiet hills and a gentle breeze moves through the tall grass.',
  'Good habits are built one small step at a time, and steady practice matters more than occasional bursts of effort, so keep going even when progress feels slow.',
  'A well designed tool should feel simple to use, explain what it is doing, and handle mistakes gracefully so that people can finish their work with confidence.',
  'Every journey begins with a single step, but a map, a good pair of shoes and a little patience will make the road a lot more enjoyable for everyone involved.',
  'When you type, keep your wrists relaxed, look at the screen instead of the keys, and focus on accuracy first because speed will follow naturally with practice.',
];
/** Compare typed text with target. WPM uses the standard 5-characters-per-word convention. */
export function score(target, typed, seconds) {
  const n = Math.min(target.length, typed.length); let correct = 0;
  for (let i = 0; i < n; i++) if (typed[i] === target[i]) correct++;
  const errors = typed.length - correct;
  const minutes = seconds / 60;
  return { grossWpm: minutes > 0 ? typed.length / 5 / minutes : 0, netWpm: minutes > 0 ? Math.max(0, correct / 5 / minutes) : 0, accuracy: typed.length ? (correct / typed.length) * 100 : 100, correct, errors, typedChars: typed.length };
}

/** Prepare user-supplied practice text: one line, straight quotes/dashes (typeable on a normal keyboard). Throws a friendly error if unusable. */
export function prepareCustomText(raw, { min = 10, max = 3000 } = {}) {
  const t = String(raw ?? '').replace(/[‘’]/g, "'").replace(/[“”]/g, '"').replace(/[–—]/g, '-').replace(/…/g, '...').replace(/ /g, ' ').replace(/\s+/g, ' ').trim();
  if (t.length < min) throw new Error(`Enter at least ${min} characters of text to type.`);
  if (t.length > max) throw new Error(`That text is ${t.length.toLocaleString('en-US')} characters. Please keep it under ${max.toLocaleString('en-US')}.`);
  return t;
}
