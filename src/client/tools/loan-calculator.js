import { calcTool, fmt } from './_calc.js';
import { loan, amortization } from '../../engines/calculations/finance.js';
export default (root) => calcTool(root, {
  fields: [{ id: 'p', label: 'Loan amount', unit: 'currency', value: 10000, min: 0 }, { id: 'r', label: 'Annual interest rate (APR)', unit: '%', value: 7.5, min: 0 }, { id: 'y', label: 'Term', unit: 'years', value: 5, min: 0 }, { id: 'm', label: 'Additional months', value: 0, min: 0 }, { id: 'sched', label: 'Show first 12 months of the schedule', type: 'checkbox', value: false }],
  compute: (v) => {
    const a = { principal: v.p, annualRate: v.r, years: v.y || 0, months: v.m || 0 }; const l = loan(a);
    const res = { big: { label: 'Estimated monthly payment', value: fmt(l.payment) }, rows: [['Total of payments', fmt(l.totalPaid)], ['Total interest', fmt(l.totalInterest)], ['Number of payments', String(l.n)]], note: 'Estimate for a fixed-rate loan with equal monthly payments: M = P·r ÷ (1 − (1 + r)^−n) where r is the monthly rate (APR ÷ 12). Fees, insurance and lender rounding are not included.' };
    if (v.sched) res.table = { caption: 'Payment schedule', head: ['Month', 'Payment', 'Principal', 'Interest', 'Balance'], rows: amortization(a, 12).map((r) => [r.month, fmt(r.payment), fmt(r.principal), fmt(r.interest), fmt(r.balance)]) };
    return res;
  },
});
