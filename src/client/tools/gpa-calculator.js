import { h, button } from '../ui.js';
import { calcTool, fmt } from './_calc.js';
import { gpa, GRADES } from '../../engines/calculations/misc.js';
// Dynamic course rows built on top of a manual UI (not the generic form kit).
import { statusBox, copyButton } from '../ui.js';
export default (root) => {
  const rows = []; const body = h('div'); const msg = statusBox(); const out = h('div', { 'aria-live': 'polite' }); let last = '';
  const grades = Object.keys(GRADES);
  function addRow(name = '', grade = 'A', credits = 3) {
    const n = h('input', { type: 'text', value: name, placeholder: 'Course (optional)', 'aria-label': 'Course name' });
    const g = h('select', { 'aria-label': 'Grade' }, grades.map((x) => h('option', { value: x }, x))); g.value = grade;
    const c = h('input', { type: 'number', value: credits, min: 0, step: 'any', 'aria-label': 'Credits' });
    const rm = button('Remove', () => { rows.splice(rows.indexOf(r), 1); r.el.remove(); run(); }, 'btn-secondary btn-sm');
    const el = h('div', { class: 'row', style: { alignItems: 'end', marginBottom: '.5rem' } }, n, g, c, rm);
    const r = { el, g, c }; rows.push(r); body.append(el);
    [g, c].forEach((x) => x.addEventListener('input', run));
  }
  function run() {
    out.replaceChildren(); msg.clear();
    try {
      const r = gpa(rows.map((x) => ({ grade: x.g.value, credits: Number(x.c.value) })));
      out.append(h('div', { class: 'stat' }, h('span', {}, 'GPA (4.0 scale)'), h('div', { class: 'big-result' }, r.gpa.toFixed(2))), h('div', { class: 'stats' }, h('div', { class: 'stat' }, h('b', {}, fmt(r.credits, 1)), h('span', {}, 'Total credits')), h('div', { class: 'stat' }, h('b', {}, fmt(r.points, 2)), h('span', {}, 'Quality points'))), h('p', { class: 'hint' }, 'GPA = Σ(grade points × credits) ÷ Σ credits, using the common US 4.0 scale shown in the grade list. Your school may use a different scale or weighting.'));
      last = `GPA: ${r.gpa.toFixed(2)} (${r.credits} credits)`;
    } catch (e) { msg.set('err', e.message); }
  }
  addRow('', 'A', 3); addRow('', 'B+', 3); addRow('', 'A-', 4);
  root.append(h('p', { class: 'hint' }, 'Grades use the common 4.0 scale (A = 4.0, A− = 3.7, B+ = 3.3 …).'), body, h('div', { class: 'actions' }, button('Add course', () => { addRow(); run(); }), button('Reset', () => { rows.length = 0; body.replaceChildren(); addRow(); addRow(); out.replaceChildren(); msg.clear(); run(); }), copyButton(() => last, 'Copy result')), h('div', { style: { marginTop: '1rem' } }, msg, out));
  run();
};
