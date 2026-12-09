// Independent EAN-13 / EAN-8 / UPC-A decoder for tests: takes one row of a rendered barcode and returns the digits (or null).
const L = ['0001101', '0011001', '0010011', '0111101', '0100011', '0110001', '0101111', '0111011', '0110111', '0001011'];
const R = L.map((c) => [...c].map((b) => (b === '0' ? '1' : '0')).join('')), G = R.map((c) => [...c].reverse().join(''));
const PAR = ['LLLLLL', 'LLGLGG', 'LLGGLG', 'LLGGGL', 'LGLLGG', 'LGGLLG', 'LGGGLL', 'LGLGLG', 'LGLGGL', 'LGGLGL'];
/** dark: array of booleans (one pixel column each). Returns a module bit string ('1' = bar). */
export function modulesFromRow(dark) {
  const runs = []; let cur = dark[0], n = 0; for (const d of dark) { if (d === cur) n++; else { runs.push([cur, n]); cur = d; n = 1; } } runs.push([cur, n]);
  while (runs.length && !runs[0][0]) runs.shift(); while (runs.length && !runs.at(-1)[0]) runs.pop();
  const unit = Math.min(...runs.map((r) => r[1])); return runs.map(([d, w]) => (d ? '1' : '0').repeat(Math.max(1, Math.round(w / unit)))).join('');
}
const find = (tbl, bits) => tbl.indexOf(bits);
export function decodeEan(bits) {
  if (bits.length === 95) {
    if (!bits.startsWith('101') || bits.slice(45, 50) !== '01010' || !bits.endsWith('101')) return null;
    const left = bits.slice(3, 45), right = bits.slice(50, 92); let digits = '', par = '';
    for (let i = 0; i < 6; i++) { const seg = left.slice(i * 7, i * 7 + 7); let d = find(L, seg); if (d >= 0) par += 'L'; else { d = find(G, seg); if (d < 0) return null; par += 'G'; } digits += d; }
    const first = PAR.indexOf(par); if (first < 0) return null; let out = String(first) + digits;
    for (let i = 0; i < 6; i++) { const d = find(R, right.slice(i * 7, i * 7 + 7)); if (d < 0) return null; out += d; }
    return out;
  }
  if (bits.length === 67) {
    if (!bits.startsWith('101') || bits.slice(31, 36) !== '01010' || !bits.endsWith('101')) return null; let out = '';
    for (let i = 0; i < 4; i++) { const d = find(L, bits.slice(3 + i * 7, 10 + i * 7)); if (d < 0) return null; out += d; }
    for (let i = 0; i < 4; i++) { const d = find(R, bits.slice(36 + i * 7, 43 + i * 7)); if (d < 0) return null; out += d; }
    return out;
  }
  return null;
}
