import { calcTool } from './_calc.js';
import { parseFraction, fractionOp, fractionText, mixedText } from '../../engines/calculations/misc.js';
export default (root) => calcTool(root, {
  fields: [{ id: 'a', label: 'First fraction', type: 'text', value: '1/2', hint: 'Examples: 3/4, 2 1/2, 5' }, { id: 'op', label: 'Operation', type: 'select', value: '+', options: [['+', 'Add (+)'], ['-', 'Subtract (−)'], ['*', 'Multiply (×)'], ['/', 'Divide (÷)']] }, { id: 'b', label: 'Second fraction', type: 'text', value: '1/3' }],
  compute: (v) => {
    const a = parseFraction(v.a), b = parseFraction(v.b), r = fractionOp(a, v.op, b);
    return { big: { label: 'Result (simplified)', value: fractionText(r) }, rows: [['Mixed number', mixedText(r)], ['Decimal', String(Number((r.n / r.d).toPrecision(10)))]], note: 'Results are reduced using the greatest common divisor.' };
  },
});
