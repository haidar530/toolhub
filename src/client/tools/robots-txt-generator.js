import { h, button, copyButton, download, field, statusBox } from '../ui.js';
import { robotsTxt } from '../../engines/seo/seo.js';
export default (root) => {
  const groups = []; const box = h('div'); const out = h('textarea', { class: 'mono', readOnly: true, style: { minHeight: '200px' }, 'aria-label': 'robots.txt' }); const msg = statusBox();
  const sm = h('textarea', { style: { minHeight: '70px' }, 'aria-label': 'Sitemap URLs', placeholder: 'https://example.com/sitemap.xml' });
  const lines = (t) => t.split(/\r?\n/).map((s) => s.trim()).filter(Boolean);
  function add(agent = '*', dis = '', allow = '') {
    const a = h('input', { type: 'text', value: agent, 'aria-label': 'User-agent' }), d = h('textarea', { style: { minHeight: '70px' }, 'aria-label': 'Disallow paths', placeholder: '/admin/\n/private/', value: dis }), al = h('textarea', { style: { minHeight: '70px' }, 'aria-label': 'Allow paths', placeholder: '/admin/public/', value: allow });
    const g = { a, d, al }; const rm = button('Remove group', () => { groups.splice(groups.indexOf(g), 1); el.remove(); run(); }, 'btn-secondary btn-sm');
    const el = h('div', { class: 'card', style: { padding: '1rem', marginBottom: '1rem' } }, h('div', { class: 'row' }, field('User-agent', a, '* means all crawlers; or e.g. Googlebot'), field('Disallow (one path per line)', d, 'Leave empty to allow everything.'), field('Allow (optional)', al)), rm);
    g.el = el; groups.push(g); box.append(el); [a, d, al].forEach((x) => x.addEventListener('input', run));
  }
  function run() { msg.clear(); try { out.value = robotsTxt({ groups: groups.map((g) => ({ agent: g.a.value, disallow: lines(g.d.value), allow: lines(g.al.value) })), sitemaps: lines(sm.value) }); } catch (e) { out.value = ''; msg.set('err', e.message); } }
  sm.addEventListener('input', run); add('*', '/admin/', ''); run();
  root.append(box, h('div', { class: 'actions' }, button('Add another user-agent group', () => { add('Googlebot'); run(); })), field('Sitemap URLs (optional, one per line)', sm), msg, field('robots.txt', out), h('div', { class: 'actions' }, copyButton(() => out.value), button('Download robots.txt', () => out.value && download(new Blob([out.value], { type: 'text/plain' }), 'robots.txt'))), h('p', { class: 'hint' }, 'robots.txt is a request to well-behaved crawlers, not a security tool: blocked URLs can still be visited and can still appear in search results if linked elsewhere. Use noindex or authentication to keep pages private. Place the file at the root of your domain.'));
};
