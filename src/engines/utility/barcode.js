// Per-standard validation for the barcode generator. Pure functions (no DOM).
const digits = (s) => /^\d+$/.test(s);
/** GS1 check digit for a digit string WITHOUT its check digit (EAN-13/EAN-8/UPC-A/ITF-14 use the same weighting from the right). */
export function gs1CheckDigit(body) {
  let sum = 0; for (let i = 0; i < body.length; i++) { const d = Number(body[body.length - 1 - i]); sum += d * (i % 2 === 0 ? 3 : 1); }
  return (10 - (sum % 10)) % 10;
}
const fixedLen = (name, value, lens, bodyLen) => {
  if (!digits(value)) return { ok: false, message: `${name} accepts digits only (0–9). Remove letters, spaces and symbols.` };
  if (!lens.includes(value.length)) return { ok: false, message: `${name} needs ${lens.join(' or ')} digits; you entered ${value.length}.` };
  const body = value.slice(0, bodyLen), want = gs1CheckDigit(body);
  if (value.length === bodyLen + 1 && Number(value[bodyLen]) !== want) return { ok: false, message: `The check digit is wrong: for ${body} it should be ${want}, not ${value[bodyLen]}. Enter just the first ${bodyLen} digits and it will be added for you.` };
  return { ok: true, normalized: body + want, note: value.length === bodyLen ? `Check digit ${want} added automatically.` : 'Check digit is correct.' };
};
export function validateBarcode(format, raw) {
  const value = String(raw ?? '');
  if (!value) return { ok: false, message: 'Enter a value to encode.' };
  switch (format) {
    case 'EAN13': return fixedLen('EAN-13', value, [12, 13], 12);
    case 'EAN8': return fixedLen('EAN-8', value, [7, 8], 7);
    case 'UPC': return fixedLen('UPC-A', value, [11, 12], 11);
    case 'ITF14': return fixedLen('ITF-14', value, [13, 14], 13);
    case 'CODE39': { const bad = [...value].find((c) => !/[0-9A-Z \-.$/+%]/.test(c)); if (bad) return { ok: false, message: `Code 39 supports capital letters A–Z, digits, space and - . $ / + % only. “${bad}” is not allowed${/[a-z]/.test(bad) ? ' (use capital letters)' : ''}.` }; return { ok: true, normalized: value }; }
    case 'codabar': { if (!/^[A-D][0-9\-$:/.+]+[A-D]$/i.test(value)) return { ok: false, message: 'Codabar must start and end with A, B, C or D and contain digits or - $ : / . + in between, for example A12345B.' }; return { ok: true, normalized: value.toUpperCase() }; }
    case 'CODE128': { const bad = [...value].find((c) => c.charCodeAt(0) > 127); if (bad) return { ok: false, message: `Code 128 supports standard ASCII characters only. “${bad}” is not supported.` }; return { ok: true, normalized: value }; }
    default: return { ok: false, message: 'Unknown barcode type.' };
  }
}
