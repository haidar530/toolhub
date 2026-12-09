import { calcTool, fmt } from './_calc.js';
import { pctOf, whatPct, pctChange, increaseBy, decreaseBy } from '../../engines/calculations/misc.js';
import { formatNumber } from '../../engines/calculations/math.js';
const n = (x) => formatNumber(x, 10);
export default (root) => calcTool(root, {
  fields: [
    { id: 'mode', label: 'Calculation', type: 'select', value: 'of', options: [['of', 'What is X% of Y?'], ['is', 'X is what percent of Y?'], ['change', 'Percentage change from X to Y'], ['inc', 'Increase Y by X%'], ['dec', 'Decrease Y by X%']] },
    { id: 'x', label: 'X', labelFn: (v) => ({ of: 'Percentage X (%)', is: 'Part X (the number)', change: 'Starting value X', inc: 'Percentage X (%)', dec: 'Percentage X (%)' }[v.mode]), value: 15 }, { id: 'y', label: 'Y', labelFn: (v) => ({ of: 'Number Y (the whole)', is: 'Whole Y (the total)', change: 'New value Y', inc: 'Number Y (starting amount)', dec: 'Number Y (starting amount)' }[v.mode]), value: 200 },
  ],
  compute: ({ mode, x, y }) => {
    if (mode === 'of') return { big: { label: `${n(x)}% of ${n(y)}`, value: n(pctOf(x, y)) }, note: 'Formula: X ÷ 100 × Y' };
    if (mode === 'is') return { big: { label: `${n(x)} is what percent of ${n(y)}`, value: `${n(whatPct(x, y))}%` }, note: 'Formula: X ÷ Y × 100' };
    if (mode === 'change') { const c = pctChange(x, y); return { big: { label: `Change from ${n(x)} to ${n(y)}`, value: `${c >= 0 ? '+' : ''}${n(c)}%` }, note: 'Formula: (Y − X) ÷ |X| × 100' }; }
    if (mode === 'inc') return { big: { label: `${n(y)} increased by ${n(x)}%`, value: n(increaseBy(y, x)) }, note: 'Formula: Y × (1 + X ÷ 100)' };
    return { big: { label: `${n(y)} decreased by ${n(x)}%`, value: n(decreaseBy(y, x)) }, note: 'Formula: Y × (1 − X ÷ 100)' };
  },
});
