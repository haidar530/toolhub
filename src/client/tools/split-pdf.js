import { h, field, selectEl, numberInput } from '../ui.js';
import { pdfTool, asBlob } from './_pdfTool.js';
import { pagePicker } from './_pagepicker.js';
export default (root) => pdfTool(root, {
  action: 'Split PDF',
  setup(api) {
    const mode = selectEl([['selected', 'Selected pages → one file, the rest → another'], ['ranges', 'By page ranges (one file per range)'], ['every', 'Every N pages'], ['each', 'Every page as its own file']], 'ranges');
    mode.setAttribute('aria-label', 'Split mode');
    const ranges = h('input', { type: 'text', value: '1-3, 4-6', placeholder: '1-3, 4-6, 7', autocomplete: 'off', spellcheck: false }), n = numberInput(2, { min: 1, step: 1 });
    ranges.setAttribute('aria-label', 'Page ranges'); n.setAttribute('aria-label', 'Pages per file');
    const rF = field('Ranges (comma-separated, each becomes one file)', ranges, 'Example: 1-3, 4-6, 9 creates three files.'), nF = field('Pages per file', n); nF.hidden = true;
    const plan = h('p', { class: 'hint', 'aria-live': 'polite' }), err = h('div', { class: 'status err', role: 'alert', hidden: true });
    let picker = null, total = 0; const host = h('div');
    const groupsFor = async () => {
      const E = await import('../../engines/pdf-processing/pdf.js');
      if (mode.value === 'ranges') return E.parseRangeGroups(ranges.value, total);
      if (mode.value === 'every') { const k = Number(n.value); if (!Number.isInteger(k) || k < 1) throw new Error('Pages per file must be a whole number of 1 or more.'); return E.everyN(total, k); }
      if (mode.value === 'each') return E.everyN(total, 1);
      const sel = [...(picker?.pages() || [])].sort((a, b) => a - b); if (!sel.length) throw new Error('Select at least one page.');
      const rest = [...Array(total).keys()].filter((i) => !sel.includes(i)); const g = [{ label: 'selected', pages: sel }]; if (rest.length) g.push({ label: 'remaining', pages: rest }); return g;
    };
    async function update() {
      if (!picker) return; picker.setSelectable(mode.value === 'selected'); rF.hidden = mode.value !== 'ranges'; nF.hidden = mode.value !== 'every'; err.hidden = true;
      try { const g = await groupsFor(); plan.textContent = `${g.length} file${g.length === 1 ? '' : 's'} will be created: ${g.slice(0, 6).map((x) => `${x.label} (${x.pages.length} page${x.pages.length === 1 ? '' : 's'})`).join(', ')}${g.length > 6 ? ', …' : ''}.`; }
      catch (e) { plan.textContent = ''; if (!(mode.value === 'selected' && /Select at least/.test(e.message))) { err.hidden = false; err.replaceChildren(h('span', {}, e.message)); } }
      picker.refresh();
    }
    [mode, ranges, n].forEach((e) => e.addEventListener('input', update));
    api.onChange((files) => {
      picker?.destroy(); host.replaceChildren(); picker = null; const f = files[0]; if (!f) { total = 0; return; } total = f.pages;
      const badge = (i) => { try { if (mode.value === 'ranges') { const parts = ranges.value.split(',').map((x) => x.trim()).filter(Boolean); for (let k = 0; k < parts.length; k++) { const m = /^(\d*)\s*-\s*(\d*)$|^(\d+)$/.exec(parts[k]); if (!m) continue; const a = m[3] ? +m[3] : (m[1] ? +m[1] : 1), b = m[3] ? +m[3] : (m[2] ? +m[2] : total); if (i + 1 >= a && i + 1 <= b) return `File ${k + 1}`; } return null; } if (mode.value === 'every') return `File ${Math.floor(i / Math.max(1, Number(n.value) || 1)) + 1}`; if (mode.value === 'each') return `File ${i + 1}`; return picker?.pages().includes(i) ? 'Selected' : null; } catch { return null; } };
      picker = pagePicker({ bytes: f.bytes, total, label: 'Pages to put in the first file', badge, onChange: () => { if (mode.value === 'selected') update(); } }); host.append(picker.el); update();
    });
    return {
      nodes: [field('Split mode', mode), rF, nF, plan, err, host],
      async run({ files, progress }) {
        const E = await import('../../engines/pdf-processing/pdf.js'), f = files[0], groups = await groupsFor();
        if (groups.length > 300) throw new Error('That would create more than 300 files. Choose larger groups.');
        const out = []; let i = 0;
        for (const g of groups) { const [one] = await E.splitPdf(f.bytes, [g]); await E.verifyPageCount(one.bytes, g.pages.length); i++; progress(i / groups.length); const safe = g.label.replace(/\s+/g, '').replace(/[^\w.-]+/g, '_'); out.push({ name: `${f.base}-${mode.value === 'ranges' ? 'pages-' + safe : safe}.pdf`, blob: asBlob(one.bytes), note: `Verified: ${g.pages.length} page${g.pages.length === 1 ? '' : 's'} (original pages ${g.pages.length > 8 ? g.pages.slice(0, 8).map((x) => x + 1).join(', ') + ', …' : g.pages.map((x) => x + 1).join(', ')}).` }); }
        return out;
      },
    };
  },
});
