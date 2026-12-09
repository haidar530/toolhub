import { calcTool, fmt } from './_calc.js';
import { mortgage } from '../../engines/calculations/finance.js';
export default (root) => calcTool(root, {
  fields: [{ id: 'price', label: 'Home price', unit: 'currency', value: 300000 }, { id: 'dp', label: 'Down payment', unit: '%', value: 20, min: 0, max: 99 }, { id: 'r', label: 'Annual interest rate', unit: '%', value: 6.5, min: 0 }, { id: 'y', label: 'Term', unit: 'years', value: 30, min: 1 }, { id: 'tax', label: 'Property tax per year (optional)', unit: 'currency', value: 0, min: 0 }, { id: 'ins', label: 'Home insurance per year (optional)', unit: 'currency', value: 0, min: 0 }, { id: 'hoa', label: 'HOA fees per month (optional)', unit: 'currency', value: 0, min: 0 }],
  compute: (v) => {
    const m = mortgage({ price: v.price, downPaymentPct: v.dp, annualRate: v.r, years: v.y, propertyTaxYear: v.tax || 0, insuranceYear: v.ins || 0, hoaMonthly: v.hoa || 0 });
    return { big: { label: 'Estimated monthly payment', value: fmt(m.monthlyTotal) }, rows: [['Principal & interest', fmt(m.payment)], ['Property tax', fmt(m.tax)], ['Insurance', fmt(m.insurance)], ['HOA', fmt(m.hoa)], ['Loan amount', fmt(m.principal)], ['Down payment', fmt(m.down)], ['Total interest over the term', fmt(m.totalInterest)]], note: 'Estimate only. Principal & interest use the standard fixed-rate formula. Mortgage insurance, closing costs, fees and rate changes are not included; ask a lender for an official quote.' };
  },
});
