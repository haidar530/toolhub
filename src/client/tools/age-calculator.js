import { calcTool, todayISO } from './_calc.js';
import { parseISODate, age } from '../../engines/calculations/dates.js';
export default (root) => calcTool(root, {
  fields: [{ id: 'dob', label: 'Date of birth', type: 'date', value: '' }, { id: 'on', label: 'Age at date', type: 'date', value: todayISO() }],
  compute: (v) => {
    if (!v.dob) return { note: 'Choose your date of birth to see your exact age.' };
    const a = age(parseISODate(v.dob), parseISODate(v.on || todayISO()));
    return { big: { label: 'Age', value: `${a.years} years, ${a.months} months, ${a.days} days` }, rows: [['Total months', a.totalMonths.toLocaleString()], ['Total weeks', a.totalWeeks.toLocaleString()], ['Total days', a.totalDays.toLocaleString()], ['Days until next birthday', a.daysUntilBirthday === 0 ? 'Today!' : a.daysUntilBirthday]], note: 'Uses calendar dates (no time zones). A 29 February birthday is counted on 28 February in non-leap years.' };
  },
});
