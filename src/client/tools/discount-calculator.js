import { calcTool, fmt } from './_calc.js';
import { discount } from '../../engines/calculations/misc.js';
export default (root) => calcTool(root, {
  fields: [{ id: 'price', label: 'Original price', unit: 'currency', value: 100, min: 0 }, { id: 'pct', label: 'Discount', unit: '%', value: 20, min: 0, max: 100 }, { id: 'pct2', label: 'Additional discount (optional)', unit: '%', value: 0, min: 0, max: 100, hint: 'Applied after the first discount.' }, { id: 'tax', label: 'Sales tax (optional)', unit: '%', value: 0, min: 0, hint: 'Added to the discounted price.' }],
  compute: ({ price, pct, pct2, tax }) => {
    const d = discount({ price, pct, pct2: pct2 || 0, taxPct: tax || 0 });
    return { big: { label: 'Final price', value: fmt(d.total) }, rows: [['You save', fmt(d.savings)], ['Sale price before tax', fmt(d.salePrice)], ['Tax', fmt(d.tax)], ['Effective discount', fmt(d.effectivePct) + '%']], note: 'Formula: price × (1 − discount) × (1 − extra discount), then tax is added. Currency symbol omitted; use any currency.' };
  },
});
