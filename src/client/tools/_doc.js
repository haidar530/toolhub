import { loadFont } from '../fontLoader.js';
import { h, button, field, selectEl, statusBox, download, fmtBytes } from '../ui.js';
import { invoiceTotals } from '../../engines/business/business.js';
import { money, TEMPLATES } from '../../engines/pdf-processing/docgen.js';
const CURS = ['USD', 'EUR', 'GBP', 'CAD', 'AUD', 'INR', 'JPY', 'CHF', 'CNY', 'MXN', 'BRL', 'ZAR', 'AED', 'SGD', 'NZD', 'PKR'];
const esc = (s) => String(s ?? '');
export function docTool(root, kind) {
  const isInv = kind === 'invoice', today = new Date().toISOString().slice(0, 10), msg = statusBox();
  const t = (v = '', ph = '', label = '') => h('input', { type: 'text', dir: 'auto', value: v, placeholder: ph, ...(label ? { 'aria-label': label } : {}) }), a = (ph = '') => h('textarea', { dir: 'auto', style: { minHeight: '70px' }, placeholder: ph });
  const num = t(isInv ? 'INV-001' : 'R-001'), date = h('input', { type: 'date', value: today }), due = h('input', { type: 'date' }), cur = selectEl(CURS.map((c) => [c, c]), 'USD'), tpl = selectEl(Object.entries(TEMPLATES).map(([k, v]) => [k, v.label]), 'modern');
  const fromN = t('', 'Your business name'), fromA = a('Address, email, phone'), toN = t('', isInv ? 'Client name' : 'Customer name (optional)'), toA = a('Address');
  const numIn = (v, extra = {}) => h('input', { type: 'number', min: 0, step: 'any', value: v, inputmode: 'decimal', ...extra });
  const disc = numIn(0, { max: 100 }), discFixed = numIn(0), tax = numIn(0), ship = numIn(0), notes = a(isInv ? 'Payment terms, bank details, thank-you note…' : 'Thank you for your purchase');
  const logoIn = h('input', { type: 'file', accept: 'image/png,image/jpeg', 'aria-label': 'Logo image (PNG or JPG, optional)' }), logoInfo = h('p', { class: 'hint' }, 'Optional. PNG or JPG up to 2 MB, kept on your device.'), logoClear = button('Remove logo', () => { logo = null; logoIn.value = ''; logoInfo.textContent = 'Logo removed.'; logoClear.hidden = true; calc(); }, 'btn-secondary'); logoClear.hidden = true;
  let logo = null;
  logoIn.addEventListener('change', async () => {
    const f = logoIn.files[0]; if (!f) return; if (f.size > 2 * 1048576) { logoInfo.textContent = 'That logo is larger than 2 MB. Please choose a smaller PNG or JPG.'; logoIn.value = ''; return; }
    const bytes = new Uint8Array(await f.arrayBuffer()), png = bytes[0] === 0x89 && bytes[1] === 0x50, jpg = bytes[0] === 0xff && bytes[1] === 0xd8;
    if (!png && !jpg) { logoInfo.textContent = 'The logo must be a PNG or JPG image.'; logoIn.value = ''; return; }
    logo = { bytes, type: png ? 'png' : 'jpg', url: URL.createObjectURL(new Blob([bytes], { type: png ? 'image/png' : 'image/jpeg' })) }; logoInfo.textContent = `${f.name} (${fmtBytes(f.size)})`; logoClear.hidden = false; calc();
  });
  const rows = [], body = h('div', { class: 'doc-items' }), totalsEl = h('div', { 'aria-live': 'polite' }), preview = h('div', { class: 'doc-preview', 'aria-label': 'Document preview', role: 'region' });
  function addRow(d = '', q = 1, p = '') {
    const dd = t(d, 'Description', 'Item description'), qq = numIn(q, { 'aria-label': 'Quantity' }), pp = numIn(p, { placeholder: '0.00', 'aria-label': 'Unit price' }), amt = h('output', { class: 'doc-amt', 'aria-label': 'Line amount' }, '0.00'), r = { dd, qq, pp, amt };
    const rm = button('✕', () => { rows.splice(rows.indexOf(r), 1); r.el.remove(); calc(); }, 'btn-secondary', { 'aria-label': 'Remove this line' });
    r.el = h('div', { class: 'doc-row' }, dd, qq, pp, amt, rm); [dd, qq, pp].forEach((e) => e.addEventListener('input', calc)); rows.push(r); body.append(r.el);
  }
  const items = () => rows.map((r) => ({ desc: r.dd.value, qty: r.qq.value === '' ? 0 : Number(r.qq.value), price: r.pp.value === '' ? 0 : Number(r.pp.value) })).filter((i) => i.desc || i.price);
  const model = () => ({ kind, number: num.value, date: date.value, due: due.value, from: { name: fromN.value, address: fromA.value }, to: { name: toN.value, address: toA.value }, items: items(), discountPct: Number(disc.value) || 0, discountFixed: Number(discFixed.value) || 0, taxPct: Number(tax.value) || 0, shipping: Number(ship.value) || 0, currency: cur.value, notes: notes.value, template: tpl.value, logo });
  function renderPreview(m, tt) {
    const T = TEMPLATES[m.template], line = (l, v, b) => h('div', { class: 'pv-tot' + (b ? ' b' : '') }, h('span', {}, l), h('span', {}, v));
    preview.style.setProperty('--pv-accent', T.accentCss);
    preview.replaceChildren(
      h('div', { class: 'pv-head' }, h('div', {}, m.logo ? h('img', { src: m.logo.url, alt: 'Your logo', class: 'pv-logo' }) : null, h('div', { class: 'pv-title' }, isInv ? 'INVOICE' : 'RECEIPT')), h('div', { class: 'pv-meta' }, h('strong', {}, `# ${esc(m.number)}`), h('div', {}, `Date: ${esc(m.date)}`), isInv && m.due ? h('div', {}, `Due: ${esc(m.due)}`) : null)),
      h('div', { class: 'pv-parties' }, h('div', {}, h('small', {}, isInv ? 'FROM' : 'SOLD BY'), h('strong', { dir: 'auto' }, esc(m.from.name)), h('div', { class: 'pv-pre', dir: 'auto' }, esc(m.from.address))), h('div', {}, h('small', {}, isInv ? 'BILL TO' : 'CUSTOMER'), h('strong', { dir: 'auto' }, esc(m.to.name)), h('div', { class: 'pv-pre', dir: 'auto' }, esc(m.to.address)))),
      h('table', { class: 'pv-table' }, h('thead', {}, h('tr', {}, h('th', {}, 'Description'), h('th', {}, 'Qty'), h('th', {}, 'Unit price'), h('th', {}, 'Amount'))), h('tbody', {}, ...tt.lines.map((l) => h('tr', {}, h('td', { dir: 'auto' }, esc(l.desc)), h('td', {}, String(l.qty)), h('td', {}, money(Number(l.price), m.currency)), h('td', {}, money(l.amount, m.currency)))))),
      h('div', { class: 'pv-totals' }, line('Subtotal', money(tt.subtotal, m.currency)), tt.discount ? line('Discount', '−' + money(tt.discount, m.currency)) : null, m.taxPct ? line(`Tax (${m.taxPct}%)`, money(tt.tax, m.currency)) : null, tt.shipping ? line('Shipping', money(tt.shipping, m.currency)) : null, line('Total', money(tt.total, m.currency), true)),
      m.notes ? h('div', { class: 'pv-notes' }, h('small', {}, 'NOTES'), h('div', { class: 'pv-pre', dir: 'auto' }, esc(m.notes))) : null);
  }
  function calc() {
    msg.clear(); totalsEl.replaceChildren();
    try {
      const m = model(); if (!m.items.length) { preview.replaceChildren(h('p', { class: 'hint' }, 'Add at least one item with a description or price to see the preview.')); return; }
      const tt = invoiceTotals(m);
      rows.forEach((r) => { const q = Number(r.qq.value) || 0, p = Number(r.pp.value) || 0; r.amt.textContent = money(q * p, m.currency); });
      renderPreview(m, tt); if (isInv && m.due && m.date && m.due < m.date) msg.set('warn', 'The due date is before the invoice date.');
    } catch (e) { msg.set('err', e.message); preview.replaceChildren(h('p', { class: 'hint' }, 'Fix the highlighted problem to see the preview.')); }
  }
  async function build() {
    msg.clear(); const m = model();
    const { buildDocumentPdf } = await import('../../engines/pdf-processing/docgen.js'); const { bytes, unsupported } = await buildDocumentPdf(m, { loadFont });
    return { blob: new Blob([bytes], { type: 'application/pdf' }), m, unsupported };
  }
  async function pdf(print = false) {
    try { const { blob, m, unsupported } = await build(); const name = `${kind}-${(m.number || 'document').replace(/[^\w.-]+/g, '_')}.pdf`; if (unsupported.length) msg.set('warn', `These characters are not covered by the bundled fonts (for example Korean or Bengali) and were replaced with “?”: ${unsupported.slice(0, 20).join(' ')}`);
      if (print) { const w = window.open(URL.createObjectURL(blob), '_blank'); if (!w) msg.set('warn', 'Your browser blocked the new tab. Use Download PDF and print the file instead.'); } else download(blob, name); }
    catch (e) { msg.set('err', e.message); }
  }
  [num, date, due, cur, tpl, fromN, fromA, toN, toA, disc, discFixed, tax, ship, notes].forEach((e) => e.addEventListener('input', calc));
  addRow('', 1, '');
  const hdr = h('div', { class: 'doc-row doc-hdr', 'aria-hidden': 'true' }, h('span', {}, 'Description'), h('span', {}, 'Qty'), h('span', {}, 'Unit price'), h('span', {}, 'Amount'), h('span', {}));
  root.append(h('div', { class: 'cols-2' }, h('div', {}, h('h2', { style: { fontSize: '1.05rem' } }, isInv ? 'From' : 'Sold by'), field('Business name', fromN), field('Address / contact', fromA), field('Logo', h('div', {}, logoIn, logoInfo, logoClear))), h('div', {}, h('h2', { style: { fontSize: '1.05rem' } }, isInv ? 'Bill to' : 'Customer'), field('Name', toN), field('Address', toA))),
    h('div', { class: 'row' }, field(isInv ? 'Invoice number' : 'Receipt number', num), field(isInv ? 'Invoice date' : 'Date', date), isInv ? field('Due date (optional)', due) : null, field('Currency', cur), field('Template', tpl)),
    h('h2', { style: { fontSize: '1.05rem', marginTop: '1rem' } }, 'Items'), hdr, body, button('+ Add item', () => { addRow(); calc(); }, 'btn-secondary'),
    h('div', { class: 'row', style: { marginTop: '1rem' } }, field('Discount (%)', disc), field('Discount (fixed amount)', discFixed), field('Tax rate (%)', tax), field('Shipping / fees', ship)), field(isInv ? 'Notes / payment terms' : 'Notes', notes), msg, totalsEl,
    h('h2', { style: { fontSize: '1.05rem', marginTop: '1rem' } }, 'Preview'), preview, h('div', { class: 'actions', style: { marginTop: '1rem' } }, button('Download PDF', () => pdf(false), 'btn-primary'), button('Open PDF to print', () => pdf(true), 'btn-secondary')),
    h('p', { class: 'hint', style: { marginTop: '1rem' } }, 'Totals are calculated in your browser: line amount = quantity × unit price; discount comes off the subtotal (percentage plus fixed amount); tax is charged on the discounted subtotal; shipping is added last. Amounts are rounded to 2 decimals per line. Check the figures before you send the document; this tool does not give tax or legal advice.'));
  calc();
}
