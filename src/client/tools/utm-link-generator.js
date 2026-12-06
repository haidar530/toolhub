import { h, button, copyButton, field, statusBox } from '../ui.js';
import { utmUrl } from '../../engines/business/business.js';
export default (root) => {
  const i = (v = '', ph = '') => h('input', { type: 'text', value: v, placeholder: ph, autocomplete: 'off' }); const f = { url: i('https://example.com/landing-page', 'https://…'), source: i('newsletter', 'google, newsletter, facebook'), medium: i('email', 'cpc, email, social'), campaign: i('spring_sale', 'campaign name'), term: i('', 'paid keyword (optional)'), content: i('', 'differentiate ads/links (optional)') };
  const out = h('textarea', { class: 'mono', readOnly: true, style: { minHeight: '90px' }, 'aria-label': 'Tagged URL' }); const msg = statusBox();
  function run() { msg.clear(); try { out.value = utmUrl(Object.fromEntries(Object.entries(f).map(([k, e]) => [k, e.value]))); } catch (e) { out.value = ''; msg.set('err', e.message); } }
  Object.values(f).forEach((e) => e.addEventListener('input', run));
  root.append(field('Website URL', f.url), h('div', { class: 'row' }, field('Campaign source *', f.source), field('Campaign medium *', f.medium), field('Campaign name *', f.campaign)), h('div', { class: 'row' }, field('Campaign term', f.term), field('Campaign content', f.content)), msg, field('Tagged URL', out), h('div', { class: 'actions' }, copyButton(() => out.value, 'Copy URL')), h('p', { class: 'hint' }, 'Parameters are URL-encoded and existing query parameters on your URL are kept. Use consistent lowercase names so your analytics reports stay tidy. Do not put personal data in UTM values: they are visible in the URL.')); run();
};
