import { h, button, field, statusBox } from '../ui.js';
import { parseJson, describeJson } from '../../engines/developer/json.js';
export default (root) => {
  const input = h('textarea', { class: 'mono', style: { minHeight: '280px' }, spellcheck: false, 'aria-label': 'JSON to validate', placeholder: 'Paste JSON to validate…' }); const msg = statusBox(); const ctx = h('pre', { class: 'result-box', hidden: true });
  function check() {
    msg.clear(); ctx.hidden = true; const r = parseJson(input.value);
    if (r.ok) { const d = describeJson(r.value); msg.set('ok', `Valid JSON. Top-level type: ${d.type}${d.topLevel ? ` with ${d.topLevel} ${d.type === 'array' ? 'items' : 'keys'}` : d.type === 'object' || d.type === 'array' ? ' (empty)' : ''}. ${d.keys} ${d.keys === 1 ? 'key' : 'keys'} in total across all nested objects (array items are not counted as keys), ${d.objects} ${d.objects === 1 ? 'object' : 'objects'}, ${d.arrays} ${d.arrays === 1 ? 'array' : 'arrays'}, nesting depth ${d.depth}.`); return; }
    msg.set('err', `${r.message}${r.line ? ` — line ${r.line}, column ${r.column}` : ''}`);
    if (r.line) { const lines = input.value.split('\n'); const from = Math.max(0, r.line - 3); ctx.hidden = false; ctx.textContent = lines.slice(from, r.line + 1).map((l, i) => `${String(from + i + 1).padStart(4)} | ${l}${from + i + 1 === r.line ? `\n     | ${' '.repeat(Math.max(0, r.column - 1))}^` : ''}`).join('\n'); if (input.setSelectionRange && r.position != null) { input.focus(); input.setSelectionRange(r.position, Math.min(input.value.length, r.position + 1)); } }
  }
  root.append(field('JSON', input), h('div', { class: 'actions' }, button('Validate', check, 'btn-primary'), button('Clear', () => { input.value = ''; msg.clear(); ctx.hidden = true; })), msg, ctx);
};
