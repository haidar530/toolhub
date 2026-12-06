export const round2 = (x) => Math.round((x + Number.EPSILON) * 100) / 100;
export function invoiceTotals({ items, discountPct = 0, discountFixed = 0, taxPct = 0, shipping = 0 }) {
  if (!items.length) throw new Error('Add at least one line item');
  const lines = items.map((it, i) => { const q = Number(it.qty), p = Number(it.price); if (!(q >= 0) || !(p >= 0)) throw new Error(`Line ${i + 1}: quantity and price must be 0 or more`); return { ...it, amount: round2(q * p) }; });
  const subtotal = round2(lines.reduce((s, l) => s + l.amount, 0));
  if (discountPct < 0 || discountPct > 100) throw new Error('Discount percentage must be between 0 and 100');
  const discount = round2(Math.min(subtotal, subtotal * (discountPct / 100) + (discountFixed || 0)));
  const taxable = round2(subtotal - discount); const tax = round2(taxable * (taxPct / 100));
  const total = round2(taxable + tax + (shipping || 0));
  return { lines, subtotal, discount, taxable, tax, shipping: shipping || 0, total };
}
export function margins({ cost, price }) {
  if (!(cost >= 0) || !(price >= 0)) throw new Error('Cost and price cannot be negative');
  if (price === 0) throw new Error('Selling price must be greater than 0 to calculate margin');
  const profit = price - cost; return { profit, marginPct: (profit / price) * 100, markupPct: cost > 0 ? (profit / cost) * 100 : null };
}
export const priceForMargin = (cost, marginPct) => { if (marginPct >= 100) throw new Error('Margin must be below 100%'); return cost / (1 - marginPct / 100); };
export const priceForMarkup = (cost, markupPct) => cost * (1 + markupPct / 100);
export function adRevenue({ pageviews, mode = 'rpm', rpm = 0, ctrPct = 0, cpc = 0, adsPerPage = 1 }) {
  if (!(pageviews >= 0)) throw new Error('Page views cannot be negative');
  let daily, details = {};
  if (mode === 'rpm') { if (!(rpm >= 0)) throw new Error('RPM cannot be negative'); daily = (pageviews / 1000) * rpm; }
  else { if (ctrPct < 0 || ctrPct > 100) throw new Error('CTR must be between 0 and 100'); if (!(cpc >= 0)) throw new Error('CPC cannot be negative'); const clicks = pageviews * adsPerPage * (ctrPct / 100); daily = clicks * cpc; details.clicks = clicks; }
  return { daily, monthly: daily * 30, yearly: daily * 365, ...details };
}
export function utmUrl({ url, source, medium, campaign, term, content }) {
  let u; try { u = new URL(url); } catch { throw new Error('Enter a full website URL starting with http:// or https://'); }
  if (!/^https?:$/.test(u.protocol)) throw new Error('The URL must start with http:// or https://');
  if (!source || !medium || !campaign) throw new Error('Campaign source, medium and name are required');
  const set = { utm_source: source, utm_medium: medium, utm_campaign: campaign, utm_term: term, utm_content: content };
  for (const [k, v] of Object.entries(set)) { if (v && v.trim()) u.searchParams.set(k, v.trim()); }
  return u.toString();
}
