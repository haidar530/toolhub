// Original hero illustration (inline SVG, ~3 KB): an image, a PDF page, text, a QR code, a palette and a code tile
// floating around a browser window. Colours come from CSS variables, so it follows light and dark themes.
const qr = (() => {
  const cells = ['1110111', '1010101', '1110101', '0001010', '1101110', '0101011', '1110100'];
  return cells.map((r, y) => [...r].map((c, x) => (c === '1' ? `<rect x="${x * 7}" y="${y * 7}" width="6" height="6" rx="1"/>` : '')).join('')).join('');
})();
export const heroArt = `<svg class="hero-svg" viewBox="0 0 480 400" width="480" height="400" aria-hidden="true" focusable="false">
<circle cx="250" cy="200" r="178" class="ha-soft"/>
<g class="ha-card"><rect x="56" y="62" width="368" height="252" rx="20"/><path d="M56 106h368" class="ha-sep"/></g>
<circle cx="82" cy="84" r="6" class="ha-line"/><circle cx="102" cy="84" r="6" class="ha-line"/><circle cx="122" cy="84" r="6" class="ha-line"/>
<g transform="translate(80 128)">
<rect width="112" height="96" rx="12" class="ha-soft"/><circle cx="82" cy="28" r="10" class="ha-p2"/><path d="M0 84l34-40 24 26 18-18 36 32v8a12 12 0 0 1-12 12H12A12 12 0 0 1 0 96z" class="ha-p"/>
<rect y="108" width="112" height="10" rx="5" class="ha-line"/>
</g>
<g transform="translate(212 118)"><path d="M0 8a8 8 0 0 1 8-8h50l32 32v100a8 8 0 0 1-8 8H8a8 8 0 0 1-8-8z" class="ha-page"/><path d="M58 0v24a8 8 0 0 0 8 8h24" class="ha-fold"/><rect x="14" y="48" width="40" height="18" rx="4" class="ha-p"/><text x="34" y="62" text-anchor="middle" class="ha-t">PDF</text><rect x="14" y="80" width="62" height="6" rx="3" class="ha-line"/><rect x="14" y="94" width="50" height="6" rx="3" class="ha-line"/><rect x="14" y="108" width="58" height="6" rx="3" class="ha-line"/></g>
<g transform="translate(330 128)"><rect width="76" height="96" rx="12" class="ha-soft"/><text x="14" y="46" class="ha-aa">Aa</text><rect x="14" y="58" width="48" height="6" rx="3" class="ha-p"/><rect x="14" y="72" width="36" height="6" rx="3" class="ha-line"/></g>
<rect x="80" y="262" width="326" height="10" rx="5" class="ha-line"/><rect x="80" y="262" width="210" height="10" rx="5" class="ha-p"/>
<g transform="translate(14 30)" class="ha-float"><rect width="84" height="84" rx="16" class="ha-card"/><g transform="translate(17 17)" class="ha-pf">${qr}</g></g>
<g transform="translate(394 24)" class="ha-float"><rect width="72" height="72" rx="16" class="ha-card"/><circle cx="26" cy="30" r="9" fill="#f59e0b"/><circle cx="46" cy="30" r="9" class="ha-p"/><circle cx="36" cy="46" r="9" fill="#10b981"/></g>
<g transform="translate(376 296)" class="ha-float"><rect width="84" height="68" rx="16" class="ha-card"/><path d="M30 22l-12 12 12 12M54 22l12 12-12 12M44 18l-6 32" class="ha-code"/></g>
<g transform="translate(36 306)" class="ha-float"><rect width="76" height="62" rx="16" class="ha-card"/><rect x="14" y="14" width="48" height="12" rx="4" class="ha-soft"/><circle cx="20" cy="40" r="4" class="ha-p"/><circle cx="34" cy="40" r="4" class="ha-p"/><circle cx="48" cy="40" r="4" class="ha-p"/><circle cx="62" cy="40" r="4" class="ha-p2"/></g>
</svg>`;
