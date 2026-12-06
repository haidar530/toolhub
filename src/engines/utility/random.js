// Unbiased secure random helpers (rejection sampling over crypto.getRandomValues).
const c = () => globalThis.crypto;
export function randomInt(min, max) { // inclusive, uses 32-bit chunks
  if (!Number.isSafeInteger(min) || !Number.isSafeInteger(max)) throw new Error('Min and max must be whole numbers');
  if (min > max) throw new Error('Min must not be greater than max');
  const range = max - min + 1; if (range > 2 ** 32) throw new Error('The range is too large (max 4,294,967,296 values)');
  if (range === 1) return min;
  const limit = Math.floor(2 ** 32 / range) * range; const buf = new Uint32Array(1);
  do { c().getRandomValues(buf); } while (buf[0] >= limit);
  return min + (buf[0] % range);
}
export function randomNumbers({ min, max, count, unique = false, sort = false }) {
  count = Math.floor(count); if (!(count >= 1) || count > 10000) throw new Error('Count must be between 1 and 10,000');
  if (unique) {
    const range = max - min + 1; if (count > range) throw new Error(`You asked for ${count} unique numbers but the range only has ${range}`);
    const seen = new Set(); while (seen.size < count) seen.add(randomInt(min, max)); const a = [...seen]; return sort ? a.sort((x, y) => x - y) : a;
  }
  const a = Array.from({ length: count }, () => randomInt(min, max)); return sort ? a.sort((x, y) => x - y) : a;
}
export function shuffle(arr) { const a = [...arr]; for (let i = a.length - 1; i > 0; i--) { const j = randomInt(0, i); [a[i], a[j]] = [a[j], a[i]]; } return a; }
export function pickNames(list, count = 1, unique = true) {
  if (!list.length) throw new Error('Add at least one name'); if (unique && count > list.length) throw new Error(`Only ${list.length} names available`);
  return unique ? shuffle(list).slice(0, count) : Array.from({ length: count }, () => list[randomInt(0, list.length - 1)]);
}
export const parseNames = (t) => t.split(/\r?\n|,/).map((s) => s.trim()).filter(Boolean);
