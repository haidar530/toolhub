import { calcTool, fmt } from './_calc.js';
import { interest } from '../../engines/calculations/finance.js';
export default (root) => calcTool(root, {
  fields: [{ id: 'mode', label: 'Interest type', type: 'select', value: 'compound', options: [['compound', 'Compound'], ['simple', 'Simple']] }, { id: 'p', label: 'Starting amount', unit: 'currency', value: 1000, min: 0 }, { id: 'r', label: 'Annual interest rate', unit: '%', value: 5, min: 0 }, { id: 'y', label: 'Time', unit: 'years', value: 10, min: 0 },
    { id: 'm', label: 'Compounding', type: 'select', value: '12', options: [['1', 'Annually'], ['2', 'Semi-annually'], ['4', 'Quarterly'], ['12', 'Monthly'], ['365', 'Daily']], show: (v) => v.mode === 'compound' }, { id: 'c', label: 'Monthly contribution (optional)', unit: 'currency', value: 0, min: 0, show: (v) => v.mode === 'compound' }],
  compute: (v) => {
    const r = interest({ principal: v.p, annualRate: v.r, years: v.y, mode: v.mode, compoundsPerYear: Number(v.m), monthlyContribution: v.c || 0 });
    return { big: { label: 'Future value', value: fmt(r.futureValue) }, rows: [['Interest earned', fmt(r.interest)], ['Starting amount', fmt(r.principal)], ['Contributions added', fmt(r.contributions)]], note: v.mode === 'simple' ? 'Simple interest: I = P × r × t.' : 'Compound interest: A = P(1 + r/n)^(n·t). Monthly contributions are added at the end of each month. Taxes, fees and inflation are ignored; real returns vary.' };
  },
});
