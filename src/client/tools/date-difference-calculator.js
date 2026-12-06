import { calcTool, todayISO } from './_calc.js';
import { parseISODate, dateDiff } from '../../engines/calculations/dates.js';
export default (root) => calcTool(root, {
  fields: [{ id: 'a', label: 'Start date', type: 'date', value: todayISO() }, { id: 'b', label: 'End date', type: 'date', value: todayISO() }, { id: 'inc', label: 'Include the end date in the count', type: 'checkbox', value: false }],
  compute: (v) => {
    if (!v.a || !v.b) throw new Error('Choose both dates.');
    const d = dateDiff(parseISODate(v.a), parseISODate(v.b), { includeEnd: v.inc });
    return { big: { label: 'Difference', value: `${d.years} years, ${d.months} months, ${d.days} days` }, rows: [['Total days', d.totalDays.toLocaleString()], ['Weeks and days', `${d.weeks} weeks, ${d.remDays} days`], ['Weekdays (Mon–Fri)', d.businessDays.toLocaleString()]], note: (d.swapped ? 'The dates were swapped so the earlier one is the start. ' : '') + 'Calendar dates are compared without time zones, so daylight-saving changes never affect the count. Leap years are included. Public holidays are not excluded from weekdays.' };
  },
});
