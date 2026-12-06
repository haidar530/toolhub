import { h, field, selectEl, numberInput, button, download, statusBox, fmtBytes } from '../ui.js';
export default (root) => {
  const msg = statusBox(), ta = h('textarea', { rows: 14, 'aria-label': 'Text to convert', placeholder: 'Type or paste your text here…' }), font = selectEl([['Helvetica', 'Helvetica (sans-serif)'], ['TimesRoman', 'Times (serif)'], ['Courier', 'Courier (monospace)']], 'Helvetica'), size = numberInput(12, { min: 6, max: 48, step: 1 }), page = selectEl([['A4', 'A4'], ['Letter', 'US Letter'], ['Legal', 'US Legal'], ['A5', 'A5']], 'A4'), margin = numberInput(56, { min: 18, max: 150, step: 1 }), title = h('input', { type: 'text', placeholder: 'Optional document title' });
  size.setAttribute('aria-label', 'Font size'); margin.setAttribute('aria-label', 'Margin in points'); title.setAttribute('aria-label', 'Document title');
  const result = h('div', { 'aria-live': 'polite' });
  async function make() {
    msg.clear(); result.replaceChildren(); if (!ta.value.trim()) { msg.set('err', 'Enter some text first.'); return; }
    try {
      const { textToPdf } = await import('../../engines/pdf-processing/pdf.js'), r = await textToPdf(ta.value, { font: font.value, size: Number(size.value) || 12, pageSize: page.value, margin: Number(margin.value) || 56, title: title.value.trim() }), blob = new Blob([r.bytes], { type: 'application/pdf' });
      if (r.unsupported.length) msg.set('warn', `These characters cannot be shown in the built-in PDF fonts and were replaced with “?”: ${r.unsupported.slice(0, 20).join(' ')}${r.unsupported.length > 20 ? ' …' : ''}`);
      result.append(h('div', { class: 'file-row' }, h('div', { style: { flex: '1' } }, h('strong', {}, 'document.pdf'), h('div', { class: 'hint' }, `${r.pages} page${r.pages === 1 ? '' : 's'} · ${fmtBytes(blob.size)}`)), button('Download PDF', () => download(blob, 'document.pdf'), 'btn-primary')));
    } catch (e) { msg.set('err', e.message || 'The PDF could not be created.'); }
  }
  root.append(field('Text', ta), h('div', { class: 'row' }, field('Font', font), field('Size (pt)', size), field('Page', page), field('Margin (pt)', margin)), field('Title', title), h('div', { class: 'actions' }, button('Create PDF', make, 'btn-primary')), msg, result,
    h('p', { class: 'hint', style: { marginTop: '1rem' } }, 'Uses the standard PDF fonts, which cover Western European languages. Text in other scripts (Chinese, Arabic, emoji and so on) cannot be shown and is replaced by “?”. Everything is created in your browser.'));
};
