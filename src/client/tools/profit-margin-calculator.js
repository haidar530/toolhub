import { calcTool, fmt } from './_calc.js';
import { margins, priceForMargin, priceForMarkup } from '../../engines/business/business.js';
export default (root) => calcTool(root, {
  fields: [{ id: 'mode', label: 'I want to…', type: 'select', value: 'from', options: [['from', 'Find margin and markup from cost and price'], ['price', 'Find the price for a target margin'], ['markup', 'Find the price for a target markup']] }, { id: 'cost', label: 'Cost', unit: 'currency', value: 60, min: 0 }, { id: 'price', label: 'Selling price', unit: 'currency', value: 100, min: 0, show: (v) => v.mode === 'from' }, { id: 'tm', label: 'Target margin', unit: '%', value: 40, show: (v) => v.mode === 'price' }, { id: 'tk', label: 'Target markup', unit: '%', value: 50, show: (v) => v.mode === 'markup' }],
  compute: (v) => {
    if (v.mode === 'from') { const m = margins({ cost: v.cost, price: v.price }); return { big: { label: 'Gross margin', value: fmt(m.marginPct) + '%' }, rows: [['Profit', fmt(m.profit)], ['Markup', m.markupPct == null ? 'n/a (cost is 0)' : fmt(m.markupPct) + '%']], note: 'Margin = (price − cost) ÷ price. Markup = (price − cost) ÷ cost. Gross figures only: taxes, shipping, fees and overheads are not included.' }; }
    const p = v.mode === 'price' ? priceForMargin(v.cost, v.tm) : priceForMarkup(v.cost, v.tk); const m = margins({ cost: v.cost, price: p });
    return { big: { label: 'Selling price needed', value: fmt(p) }, rows: [['Profit', fmt(m.profit)], ['Margin', fmt(m.marginPct) + '%'], ['Markup', m.markupPct == null ? 'n/a' : fmt(m.markupPct) + '%']], note: v.mode === 'price' ? 'Price = cost ÷ (1 − margin).' : 'Price = cost × (1 + markup).' };
  },
});
