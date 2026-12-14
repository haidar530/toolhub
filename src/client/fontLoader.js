// Fetches a bundled font file from this site (same origin, so the CSP stays default-src 'self'). Used by the PDF tools that embed fonts.
export const loadFont = async (file) => {
  const r = await fetch(`/fonts/${file}`);
  if (!r.ok) throw new Error(`Font file ${file} could not be loaded.`);
  return new Uint8Array(await r.arrayBuffer());
};
