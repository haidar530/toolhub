// Pure regex runner (executed inside a Web Worker by the tool so catastrophic patterns can be terminated).
export const MAX_TEXT = 200000, MAX_MATCHES = 1000;
export function runRegex({ pattern, flags, text }) {
  if (text.length > MAX_TEXT) return { error: `Test text is too long (max ${MAX_TEXT.toLocaleString()} characters).` };
  let re; try { re = new RegExp(pattern, flags.includes('g') ? flags : flags + 'g'); } catch (e) { return { error: e.message }; }
  const matches = []; let m; let truncated = false;
  while ((m = re.exec(text)) !== null) {
    matches.push({ index: m.index, text: m[0], groups: m.slice(1), named: m.groups ? { ...m.groups } : null });
    if (m[0] === '') re.lastIndex++;
    if (matches.length >= MAX_MATCHES) { truncated = true; break; }
    if (!flags.includes('g') && !flags.includes('y')) { /* single match requested but we collect first only below */ }
  }
  return { matches: flags.includes('g') ? matches : matches.slice(0, 1), truncated };
}
export const validFlags = (f) => /^[dgimsuvy]*$/.test(f) && new Set(f).size === f.length;
