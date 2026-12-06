import { calcTool, fmt } from './_calc.js';
import { calories, ACTIVITY, lbToKg, ftInToCm } from '../../engines/calculations/health.js';
export default (root) => calcTool(root, {
  fields: [
    { id: 'sex', label: 'Sex (for the equation)', type: 'select', value: 'male', options: [['male', 'Male'], ['female', 'Female']] }, { id: 'age', label: 'Age', unit: 'years', value: 30 },
    { id: 'u', label: 'Units', type: 'select', value: 'metric', options: [['metric', 'Metric (kg, cm)'], ['imperial', 'Imperial (lb, ft, in)']] },
    { id: 'kg', label: 'Weight', unit: 'kg', value: 70, show: (v) => v.u === 'metric' }, { id: 'cm', label: 'Height', unit: 'cm', value: 175, show: (v) => v.u === 'metric' },
    { id: 'lb', label: 'Weight', unit: 'lb', value: 154, show: (v) => v.u === 'imperial' }, { id: 'ft', label: 'Height', unit: 'ft', value: 5, show: (v) => v.u === 'imperial' }, { id: 'in', label: 'and', unit: 'in', value: 9, show: (v) => v.u === 'imperial' },
    { id: 'act', label: 'Activity level', type: 'select', value: 'light', options: Object.entries(ACTIVITY).map(([k, [l]]) => [k, l]) },
  ],
  compute: (v) => {
    const w = v.u === 'metric' ? v.kg : lbToKg(v.lb), hgt = v.u === 'metric' ? v.cm : ftInToCm(v.ft, v.in || 0);
    const r = calories({ sex: v.sex, age: v.age, weightKg: w, heightCm: hgt, activity: v.act });
    return { big: { label: 'Estimated maintenance calories', value: `${Math.round(r.tdee).toLocaleString()} kcal/day` }, rows: [['Basal metabolic rate (BMR)', `${Math.round(r.bmr).toLocaleString()} kcal/day`], ['Activity multiplier', String(ACTIVITY[v.act][1])]], note: 'Mifflin–St Jeor equation: BMR = 10 × kg + 6.25 × cm − 5 × age + 5 (male) or − 161 (female); maintenance = BMR × activity factor. Individual needs vary and this is only an estimate. It is not medical or dietary advice; consult a qualified professional before changing your diet, especially if you are pregnant, under 18 or have a health condition.' };
  },
});
