import { h, button, copyButton, field, selectEl, statusBox } from '../ui.js';
import { numberToWords, currencyToWords, ordinal, parseNumber } from '../../engines/text-processing/numwords.js';
export default (root) => {
  const input = h('input', { type: 'text', inputMode: 'decimal', value: '1234.56', 'aria-label': 'Number', autocomplete: 'off' });
  const mode = selectEl([['number', 'Number in words'], ['currency', 'Currency amount (dollars and cents)'], ['ordinal', 'Ordinal (first, second, third…)']], 'number');
  const out = h('div', { class: 'result-box', 'aria-live': 'polite' }); const msg = statusBox();
  function run() {
    msg.clear(); out.textContent = '';
    if (!input.value.trim()) return;
    try {
      const v = input.value;
      if (mode.value === 'currency') out.textContent = currencyToWords(v);
      else if (mode.value === 'ordinal') { const p = parseNumber(v); if (p.frac || p.neg) throw new Error('Ordinals need a positive whole number.'); out.textContent = ordinal(p.int); }
      else out.textContent = numberToWords(v);
    } catch (e) { msg.set('err', e.message); }
  }
  [input, mode].forEach((e) => e.addEventListener('input', run));
  root.append(h('div', { class: 'row' }, field('Number', input, 'Digits, optional minus sign and decimal point. Commas are ignored.'), field('Convert to', mode)), msg, out, h('div', { class: 'actions' }, copyButton(() => out.textContent, 'Copy words'))); run();
};
