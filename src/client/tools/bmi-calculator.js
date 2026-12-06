import { calcTool, fmt } from './_calc.js';
import { bmi, lbToKg, ftInToCm } from '../../engines/calculations/health.js';
export default (root) => calcTool(root, {
  fields: [
    { id: 'u', label: 'Units', type: 'select', value: 'metric', options: [['metric', 'Metric (kg, cm)'], ['imperial', 'Imperial (lb, ft, in)']] },
    { id: 'kg', label: 'Weight', unit: 'kg', value: 70, show: (v) => v.u === 'metric' }, { id: 'cm', label: 'Height', unit: 'cm', value: 175, show: (v) => v.u === 'metric' },
    { id: 'lb', label: 'Weight', unit: 'lb', value: 154, show: (v) => v.u === 'imperial' }, { id: 'ft', label: 'Height', unit: 'ft', value: 5, show: (v) => v.u === 'imperial' }, { id: 'in', label: 'and', unit: 'in', value: 9, show: (v) => v.u === 'imperial' },
  ],
  compute: (v) => {
    const r = v.u === 'metric' ? bmi({ weightKg: v.kg, heightCm: v.cm }) : bmi({ weightKg: lbToKg(v.lb), heightCm: ftInToCm(v.ft, v.in || 0) });
    return { big: { label: 'Your BMI', value: fmt(r.bmi, 1) }, rows: [['Adult range (WHO)', r.category]], note: 'BMI = weight (kg) ÷ height (m)². It is a screening number for adults, not a diagnosis: it does not measure body fat or muscle and can be misleading for athletes, older adults, pregnancy and children. Talk to a healthcare professional about your health.' };
  },
});
