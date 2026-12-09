// Loads the tool module for the current page on demand (code splitting: each tool is a separate chunk).
import { toolLoaders } from './tool-map.generated.js';
import { h, enhanceRanges } from './ui.js';
const root = document.getElementById('tool-root');
if (root) {
  const slug = root.dataset.tool;
  const load = toolLoaders[slug];
  (async () => {
    try {
      if (!load) throw new Error('Tool module not found');
      const mod = await load();
      root.replaceChildren();
      enhanceRanges(root); // every slider gets a label, live number box and unit (also those created later)
      await mod.default(root, { slug });
    } catch (err) {
      console.error(err);
      root.replaceChildren(h('div', { class: 'status err', role: 'alert' }, h('span', {}, h('strong', {}, 'Error: '), 'This tool failed to load. Please reload the page. If the problem continues, your browser may not support a feature this tool needs.')));
    }
  })();
}
