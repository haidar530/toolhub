import { h, field, stat } from '../ui.js';
import { snippet } from '../../engines/seo/seo.js';
export default (root) => {
  const title = h('input', { type: 'text', value: 'Free Online Tools for Images, PDFs and Text', 'aria-label': 'Title' }), url = h('input', { type: 'text', value: 'https://example.com/tools/', 'aria-label': 'URL' }), desc = h('textarea', { style: { minHeight: '90px' }, 'aria-label': 'Meta description' }); desc.value = 'Compress images, merge PDFs, count words and more with free browser-based tools. No sign-up required and nothing to install.';
  const canvas = document.createElement('canvas').getContext('2d'); canvas.font = '20px Arial, Helvetica, sans-serif';
  const measure = (t) => canvas.measureText(t).width;
  const prev = h('div', { class: 'card', style: { padding: '1rem 1.25rem', fontFamily: 'Arial, Helvetica, sans-serif' } }); const info = h('p', { class: 'hint', 'aria-live': 'polite' });
  function run() {
    const s = snippet({ title: title.value, url: url.value, description: desc.value }, measure);
    prev.replaceChildren(h('div', { style: { fontSize: '.85rem', color: 'var(--muted-strong)' } }, s.crumb), h('div', { style: { fontSize: '1.25rem', color: 'var(--link)', margin: '.15rem 0', lineHeight: 1.3 } }, s.title), h('div', { style: { fontSize: '.92rem', color: 'var(--muted-strong)' } }, s.description || 'No meta description. Google will pick text from the page.'));
    info.textContent = `Title: ${title.value.length} characters, about ${Math.round(measure(title.value))} px wide (desktop limit is roughly 600 px). Description: ${desc.value.length} characters (roughly 155–160 shown on desktop, fewer on mobile).${s.titleCut ? ' Your title would likely be truncated.' : ''}${s.descCut ? ' Your description would likely be truncated.' : ''}`;
  }
  [title, url, desc].forEach((e) => e.addEventListener('input', run));
  root.append(h('div', { class: 'cols-2' }, h('div', {}, field('Page title', title), field('Page URL', url), field('Meta description', desc)), h('div', {}, h('h2', { style: { fontSize: '1.05rem' } }, 'Approximate preview'), prev, info, h('p', { class: 'hint' }, 'This is an approximation. Google decides what to display and may rewrite titles and descriptions, and mobile results differ from desktop.')))); run();
};
