// Accessibility audit with axe-core (dev dependency) on key pages, both themes, desktop and phone width.
// Fails on any "serious" or "critical" violation; lower-impact findings are printed for information.
import fs from 'node:fs';
import { createRequire } from 'node:module';
import { init, run, finish, ok, out } from './harness.js';
const axeSrc = fs.readFileSync(createRequire(import.meta.url).resolve('axe-core/axe.min.js'), 'utf8');
await init();
const PAGES = ['', 'tools', 'image-tools', 'contact', 'about', 'terms-of-use', 'disclaimer', 'privacy-policy', 'image-compressor', 'image-background-remover', 'qr-code-generator', 'json-formatter', 'word-counter', 'merge-pdf', 'color-picker', 'bmi-calculator', 'invoice-generator', 'password-generator', 'typing-speed-test', 'image-cropper', 'image-blur-tool', 'pdf-compressor', 'split-pdf', 'barcode-generator', 'ad-revenue-calculator', 'scientific-calculator', 'image-background-color-changer'];
const info = [];
for (const slug of PAGES) for (const [theme, w] of [['light', 1280], ['dark', 1280], ['light', 390], ['dark', 390]]) {
  await run(`axe ${theme} ${w}px`, slug, async (p) => {
    await p.setViewportSize({ width: w, height: 900 }); await p.evaluate((t) => document.documentElement.setAttribute('data-theme', t), theme); await p.waitForTimeout(250);
    await p.evaluate(axeSrc); // the test server sends the real CSP, so run axe through evaluate (no script element)
    const res = await p.evaluate(async () => (await window.axe.run(document, { runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'best-practice'] } })).violations.map((v) => ({ id: v.id, impact: v.impact, help: v.help, nodes: v.nodes.slice(0, 3).map((n) => n.target.join(' ') + ' :: ' + (n.failureSummary || '').split('\n')[1]) })));
    for (const v of res) info.push({ page: '/' + slug, theme, w, ...v });
    const bad = res.filter((v) => v.impact === 'serious' || v.impact === 'critical');
    ok(!bad.length, bad.map((v) => `${v.id} (${v.nodes[0]})`).join(' | ').slice(0, 280));
  });
}
fs.mkdirSync(out, { recursive: true }); fs.writeFileSync(out + '/a11y-findings.json', JSON.stringify(info, null, 1));
const sum = {}; for (const v of info) sum[`${v.impact} ${v.id}`] = (sum[`${v.impact} ${v.id}`] || 0) + 1; console.log(sum);
await finish('a11y.json');
