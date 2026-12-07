// Validates every article in content/blog/ and lists what is published. Exits 1 on any error.
import { loadArticles } from '../src/blog/loader.js';
try {
  const a = loadArticles(); const live = a.filter((x) => !x.hidden);
  console.log(`${a.length} articles: ${live.length} published, ${a.filter((x) => x.draft).length} drafts, ${a.filter((x) => x.scheduled).length} scheduled`);
  for (const x of a) console.log(`${x.hidden ? (x.scheduled ? 'SCHEDULED' : 'draft    ') : 'PUBLISHED'}  ${x.slug}  (${x.words} words, ${x.readingMinutes} min${x.image ? ', image' : ''})`);
} catch (e) { console.error('Error: ' + e.message); process.exit(1); }
