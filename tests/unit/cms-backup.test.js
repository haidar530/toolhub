import { describe, it, expect, beforeEach } from 'vitest';
import { makeEnv, PNG } from '../helpers/cms-env.js';
import { handleAdminApi } from '../../src/cms/adminApi.js';
import { handlePublicApi } from '../../src/cms/publicApi.js';
import { blogResponse } from '../../src/cms/blog.js';
import { blogSitemap } from '../../src/cms/sitemap.js';
import { parseBackup } from '../../src/cms/backup.js';

const X = { 'X-Requested-With': 'toolhub-admin' };
const mkAdmin = (t, token) => (method, path, o = {}) => t.call(handleAdminApi, method, '/api/admin' + path, { token, headers: X, ...o });
const j = (r) => r.json();
const body = (n) => `<p>${'Useful words about compressing images for the web. '.repeat(n)}</p>`;
const ART = (slug, extra = {}) => ({ title: `Title ${slug}`, slug, content_html: body(8), meta_description: 'A description long enough to be useful for search results here.', seo_title: `SEO ${slug}`, focus_keyword: 'compress images', related_tools: ['image-compressor'], tags: ['images', 'tips'], ...extra });
let A, B, ta, tb, adminA, adminB;

async function seed(admin) {
  const au = await j(await admin('POST', '/authors', { body: { name: 'Fraz', bio: 'Writer' } }));
  const cat = await j(await admin('POST', '/categories', { body: { name: 'Image Tools', description: 'About images' } }));
  const fd = new FormData(); fd.append('file', new File([PNG], 'cover.png', { type: 'image/png' })); fd.append('alt', 'Cover');
  const media = await j(await admin('POST', '/media', { form: fd }));
  const live = await j(await admin('POST', '/articles', { body: ART('live-one', { author_id: au.id, category_id: cat.id, featured_media_id: media.id, image_alt: 'Cover alt', canonical_url: 'https://example.com/x', og_title: 'OG one', robots_index: false }) }));
  await admin('POST', `/articles/${live.id}/publish`, { body: {} });
  await admin('PUT', `/articles/${live.id}`, { body: { slug: 'live-renamed' } });
  const draft = await j(await admin('POST', '/articles', { body: ART('draft-two', { tags: ['drafts'] }) }));
  return { live, draft, media };
}
beforeEach(async () => {
  A = await makeEnv(); ta = await A.access.sign(); adminA = mkAdmin(A, ta);
  B = await makeEnv({ access: A.access }); tb = await B.access.sign(); adminB = mkAdmin(B, tb);
});
const count = async (t, tbl) => (await t.env.DB.prepare(`SELECT COUNT(*) AS n FROM ${tbl}`).first()).n;
const exportOf = async () => j(await adminA('GET', '/export'));

describe('export format', () => {
  it('documents that media files are not included and never contains secrets', async () => {
    await seed(adminA); await adminA('POST', '/api-keys', { body: { name: 'k', scopes: ['articles:read'] } });
    const d = await exportOf();
    expect(d.format).toBe('toolhub-cms-backup'); expect(d.version).toBe(2); expect(d.media_files_included).toBe(false); expect(d.note).toMatch(/not inside this file/i);
    expect(d.counts).toEqual({ articles: 2, authors: 1, categories: 1, tags: 3, media: 1 });
    expect(JSON.stringify(d)).not.toMatch(/key_hash|thk_[A-Za-z0-9]{8}_/);
  });
});

describe('restore: success', () => {
  it('restores authors, categories, tags, SEO metadata, slug redirects and the public site into an empty database', async () => {
    await seed(adminA); const dump = await exportOf();
    B.env.MEDIA.objects.set(dump.media[0].r2_key, { body: PNG, meta: { httpMetadata: { contentType: 'image/png' } } }); // the separately backed-up image file
    const pre = await j(await adminB('POST', '/restore/preview', { body: { backup: dump } }));
    expect(pre.ok).toBe(true); expect(pre.summary.articles).toMatchObject({ new: 2, conflict: 0 }); expect(pre.summary.authors.new).toBe(1); expect(pre.summary.images.restorable).toBe(1);
    expect(pre.articles.map((a) => a.slug).sort()).toEqual(['draft-two', 'live-renamed']); expect(JSON.stringify(pre)).not.toContain('Useful words'); // preview shows titles, not bodies
    expect(await count(B, 'articles')).toBe(0); // preview writes nothing
    const r = await adminB('POST', '/restore', { body: { backup: dump } }); expect(r.status).toBe(200); const out = await j(r);
    expect(out.result).toMatchObject({ articles_created: 2, authors_created: 1, categories_created: 1 }); expect(out.safety_backup.id).toBeGreaterThan(0);
    const list = await j(await adminB('GET', '/articles')); const live = list.items.find((a) => a.slug === 'live-renamed');
    const full = await j(await adminB('GET', `/articles/${live.id}`));
    expect(full).toMatchObject({ title: 'Title live-one', status: 'published', seo_title: 'SEO live-one', meta_description: expect.stringContaining('description'), focus_keyword: 'compress images', canonical_url: 'https://example.com/x', og_title: 'OG one', robots_index: 0, image_alt: 'Cover alt', related_tools: ['image-compressor'] });
    expect(full.author.name).toBe('Fraz'); expect(full.category.name).toBe('Image Tools'); expect(full.tags.map((x) => x.name).sort()).toEqual(['images', 'tips']); expect(full.image_url).toMatch(/^\/media\//);
    expect((await j(await adminB('GET', '/articles?status=draft'))).items.length).toBe(1);
    const html = await (await blogResponse(new Request('https://toolhub.test/blog/live-renamed/'), B.env)).text(); expect(html).toContain('Title live-one'); expect(html).toContain('noindex');
    expect((await blogResponse(new Request('https://toolhub.test/blog/live-one/'), B.env, {})).status).toBe(301); // old address still redirects
    expect((await blogResponse(new Request('https://toolhub.test/blog/draft-two/'), B.env)).status).toBe(404); // drafts stay private
  });
  it('drops the featured image (with a warning) when the image file is not in storage', async () => {
    await seed(adminA); const dump = await exportOf();
    const pre = await j(await adminB('POST', '/restore/preview', { body: { backup: dump } })); expect(pre.summary.images.missing).toBe(1);
    expect(pre.articles.find((a) => a.slug === 'live-renamed').image_missing).toBe(true);
    await adminB('POST', '/restore', { body: { backup: dump } });
    const a = (await j(await adminB('GET', '/articles'))).items.find((x) => x.slug === 'live-renamed'); expect(a.featured_media_id).toBeNull(); expect(a.image_url).toBe('');
  });
  it('accepts backups made by the first export version', async () => {
    await seed(adminA); const dump = await exportOf(); dump.version = 1; delete dump.counts;
    expect((await adminB('POST', '/restore', { body: { backup: dump } })).status).toBe(200); expect(await count(B, 'articles')).toBe(2);
  });
  it('writes the restore to the audit log', async () => {
    await seed(adminA); await adminB('POST', '/restore', { body: { backup: await exportOf() } });
    expect((await j(await adminB('GET', '/dashboard'))).audit.some((a) => a.action === 'backup.restore')).toBe(true);
  });
});

describe('restore: validation of invalid files', () => {
  const bad = async (backup, re) => {
    const before = [await count(B, 'articles'), await count(B, 'authors'), await count(B, 'backups')];
    const p = await j(await adminB('POST', '/restore/preview', { body: { backup } })); expect(p.ok).toBe(false); expect(p.errors.join(' | ')).toMatch(re);
    const r = await adminB('POST', '/restore', { body: { backup } }); expect(r.status).toBe(422); const rb = await j(r); expect([rb.error, ...(rb.details || [])].join(' | ')).toMatch(re);
    expect([await count(B, 'articles'), await count(B, 'authors'), await count(B, 'backups')]).toEqual(before); // nothing changed, no safety backup either
  };
  const good = async () => { await seed(adminA); return exportOf(); };
  it('rejects non-backups, other formats and unknown versions', async () => {
    await bad(null, /not a ToolHubs24 backup/); await bad([], /not a ToolHubs24 backup/); await bad({ format: 'something-else', version: 1 }, /not a ToolHubs24 backup/);
    await bad({ format: 'toolhub-cms-backup', version: 99 }, /not supported/);
  });
  it('rejects malformed content with clear messages', async () => {
    const d = await good();
    await bad({ ...d, articles: 'nope' }, /"articles" must be a list/);
    await bad({ ...d, articles: [{ ...d.articles[0], title: '' }] }, /Title is required/);
    await bad({ ...d, articles: [{ ...d.articles[0], slug: 'Bad Slug!' }] }, /Slug may contain/);
    await bad({ ...d, articles: [{ ...d.articles[0], slug: 'admin' }] }, /Slug may contain|reserved/);
    await bad({ ...d, articles: [{ ...d.articles[0], status: 'archived' }] }, /Status must be/);
    await bad({ ...d, articles: [{ ...d.articles[0], published_at: 'not a date' }] }, /not a valid date/);
    await bad({ ...d, authors: [{ id: 1, name: '', slug: 'x' }] }, /name is required/);
    await bad({ ...d, media: [{ id: 1, r2_key: '../../etc/passwd', mime: 'image/png' }] }, /storage key is not valid/);
    await bad({ ...d, media: [{ id: 1, r2_key: d.media[0].r2_key, mime: 'image/svg+xml' }] }, /unsupported type/);
    await bad({ ...d, articles: Array.from({ length: 201 }, (_, i) => ({ title: 't' + i, slug: 's' + i })) }, /Too many articles/);
  });
  it('rejects duplicate slugs inside one file', async () => {
    const d = await good(); const dup = { ...d.articles[0], id: 99 };
    await bad({ ...d, articles: [...d.articles, dup] }, /slug "live-renamed" appears more than once/);
    await bad({ ...d, authors: [...d.authors, { ...d.authors[0], id: 50 }] }, /appears more than once/);
  });
  it('rejects bodies that are not JSON or too large', async () => {
    expect((await adminB('POST', '/restore', { body: '{oops', raw: true })).status).toBe(400);
    expect((await adminB('POST', '/restore', { body: '{}', raw: true, headers: { ...X, 'Content-Length': '99999999' } })).status).toBe(400);
  });
  it('sanitises hostile content inside a backup', async () => {
    const d = await good(); d.articles[0].content_html = '<p>ok text here for words</p><script>alert(1)</script><img src=x onerror=alert(1)><a href="javascript:alert(1)">x</a><iframe src="https://evil.example"></iframe>';
    await adminB('POST', '/restore', { body: { backup: d } });
    const a = (await j(await adminB('GET', '/articles'))).items.find((x) => x.slug === 'live-renamed'); const full = await j(await adminB('GET', `/articles/${a.id}`));
    expect(full.content_html).toContain('ok text'); expect(full.content_html).not.toMatch(/script|onerror|javascript:|iframe/i);
  });
  it('parseBackup is pure: it never needs a database', () => {
    const r = parseBackup({ format: 'toolhub-cms-backup', version: 2, articles: [{ id: 1, title: 'Hello', slug: 'hello', status: 'draft', content_html: '<p>x</p>' }] });
    expect(r.errors).toEqual([]); expect(r.data.articles[0].slug).toBe('hello');
  });
});

describe('restore: duplicates and overwrite confirmation', () => {
  it('restoring the same file twice creates no duplicates', async () => {
    await seed(adminA); const d = await exportOf();
    await adminB('POST', '/restore', { body: { backup: d } });
    const pre = await j(await adminB('POST', '/restore/preview', { body: { backup: d } })); expect(pre.summary.articles).toMatchObject({ new: 0, conflict: 0, unchanged: 2 });
    const again = await j(await adminB('POST', '/restore', { body: { backup: d } }));
    expect(again.result).toMatchObject({ articles_created: 0, articles_skipped: 2 }); expect(await count(B, 'articles')).toBe(2); expect(await count(B, 'authors')).toBe(1); expect(await count(B, 'categories')).toBe(1);
    const slugs = (await B.env.DB.prepare('SELECT slug FROM articles').all()).results.map((r) => r.slug); expect(new Set(slugs).size).toBe(slugs.length);
  });
  it('skip mode keeps changed local articles; overwrite needs explicit confirmation and then replaces them', async () => {
    await seed(adminA); const d = await exportOf(); await adminB('POST', '/restore', { body: { backup: d } });
    const local = (await j(await adminB('GET', '/articles'))).items.find((x) => x.slug === 'draft-two'); await adminB('PUT', `/articles/${local.id}`, { body: { title: 'Locally edited', seo_title: 'Local SEO' } });
    const pre = await j(await adminB('POST', '/restore/preview', { body: { backup: d } })); const c = pre.articles.find((a) => a.slug === 'draft-two');
    expect(c.action).toBe('conflict'); expect(c.changes).toEqual(expect.arrayContaining(['title', 'seo_title'])); expect(pre.summary.overwrites).toBe(1);
    const skipped = await j(await adminB('POST', '/restore', { body: { backup: d, conflict: 'skip' } })); expect(skipped.result.articles_updated).toBe(0);
    expect((await j(await adminB('GET', `/articles/${local.id}`))).title).toBe('Locally edited');
    const no = await adminB('POST', '/restore', { body: { backup: d, conflict: 'overwrite' } }); expect(no.status).toBe(409); expect((await j(no)).error).toMatch(/Confirmation is required/);
    expect((await j(await adminB('GET', `/articles/${local.id}`))).title).toBe('Locally edited');
    const yes = await j(await adminB('POST', '/restore', { body: { backup: d, conflict: 'overwrite', confirm_overwrite: true } })); expect(yes.result.articles_updated).toBe(1);
    const after = await j(await adminB('GET', `/articles/${local.id}`)); expect(after.title).toBe('Title draft-two'); expect(after.id).toBe(local.id); expect(await count(B, 'articles')).toBe(2);
  });
  it('creates an automatic safety backup of the current data before restoring, and it can be downloaded and restored', async () => {
    await seed(adminA); const d = await exportOf(); await seed(adminB); // B already has its own content
    const before = await count(B, 'articles'); const r = await j(await adminB('POST', '/restore', { body: { backup: d, conflict: 'overwrite', confirm_overwrite: true } }));
    const list = await j(await adminB('GET', '/backups')); expect(list.items[0]).toMatchObject({ id: r.safety_backup.id, reason: 'automatic, before restore', articles: before });
    const dl = await adminB('GET', `/backups/${r.safety_backup.id}`); expect(dl.headers.get('Content-Disposition')).toContain('stored-backup'); const saved = JSON.parse(await dl.text());
    expect(saved.format).toBe('toolhub-cms-backup'); expect(saved.articles.length).toBe(before);
    const fresh = await makeEnv({ access: A.access }); const af = mkAdmin(fresh, await fresh.access.sign()); expect((await af('POST', '/restore', { body: { backup: saved } })).status).toBe(200); expect(await count(fresh, 'articles')).toBe(before);
    expect((await adminB('GET', '/backups/9999')).status).toBe(404);
  });
  it('never writes a slug that is already a redirect for a different article', async () => {
    await seed(adminB); // B has live-renamed with history slug live-one
    const d = { format: 'toolhub-cms-backup', version: 2, articles: [{ id: 5, title: 'Squatter', slug: 'live-one', status: 'draft', content_html: '<p>x</p>' }] };
    const pre = await j(await adminB('POST', '/restore/preview', { body: { backup: d } })); expect(pre.articles[0].action).toBe('blocked');
    const r = await j(await adminB('POST', '/restore', { body: { backup: d } })); expect(r.result.articles_blocked).toBe(1); expect(await count(B, 'articles')).toBe(2);
  });
  it('removes tags that no article uses after an overwrite', async () => {
    await seed(adminA); const d = await exportOf(); await adminB('POST', '/restore', { body: { backup: d } });
    const x = d.articles.find((a) => a.slug === 'draft-two'); const old = d.article_tags.filter((t) => t.article_id === x.id); const keep = d.article_tags.filter((t) => t.article_id !== x.id);
    d.article_tags = keep; d.articles = d.articles.map((a) => (a.id === x.id ? { ...a, title: 'Changed' } : a)); expect(old.length).toBe(1);
    await adminB('POST', '/restore', { body: { backup: d, conflict: 'overwrite', confirm_overwrite: true } });
    expect((await B.env.DB.prepare(`SELECT name FROM tags WHERE name = 'drafts'`).first())).toBeNull();
  });
  it('keeps only the newest 10 stored backups and handles backups larger than one chunk', async () => {
    await seed(adminB); const huge = 'word '.repeat(220000);
    await B.env.DB.prepare(`INSERT INTO articles (slug, title, content_html, status, created_at, updated_at) VALUES ('huge', 'Huge', ?, 'draft', 'x', 'x')`).bind(`<p>${huge}</p>`).run();
    for (let i = 0; i < 12; i++) await adminB('POST', '/backups', { body: {} });
    const list = await j(await adminB('GET', '/backups')); expect(list.items.length).toBe(10); expect((await B.env.DB.prepare(`SELECT COUNT(*) AS n FROM backup_parts`).first()).n).toBeGreaterThan(10);
    const dl = JSON.parse(await (await adminB('GET', `/backups/${list.items[0].id}`)).text()); expect(dl.articles.find((a) => a.slug === 'huge').content_html.length).toBeGreaterThan(1_000_000);
  });
});

describe('backup and restore are administrator-only', () => {
  const calls = [['GET', '/export'], ['POST', '/restore/preview', {}], ['POST', '/restore', {}], ['GET', '/backups'], ['POST', '/backups', {}], ['GET', '/backups/1']];
  it('rejects anonymous, forged and non-admin users, and requests without the CSRF header', async () => {
    await seed(adminA); const d = await exportOf(); const before = await count(A, 'articles');
    const outsider = await A.access.sign({ email: 'stranger@example.com' }); const forged = await A.access.sign({}, { key: A.access.otherKey });
    for (const [m, p, extra] of calls) {
      const o = (token, headers = X) => A.call(handleAdminApi, m, '/api/admin' + p, { token, headers, body: extra === undefined ? undefined : { backup: d, conflict: 'overwrite', confirm_overwrite: true } });
      expect((await o(undefined)).status, `${m} ${p} anonymous`).toBe(401);
      expect((await o(forged)).status, `${m} ${p} forged`).toBe(401);
      expect((await o(outsider)).status, `${m} ${p} non-admin`).toBe(403);
      if (m === 'POST') expect((await o(ta, {})).status, `${m} ${p} no csrf header`).toBe(403);
      if (m === 'POST') expect((await o(ta, { ...X, Origin: 'https://evil.example' })).status, `${m} ${p} cross-origin`).toBe(403);
    }
    expect(await count(A, 'articles')).toBe(before); expect(await count(A, 'backups')).toBe(0);
  });
  it('API keys cannot reach any backup or restore route', async () => {
    const k = await j(await adminA('POST', '/api-keys', { body: { name: 'all', scopes: ['articles:read', 'articles:write', 'articles:publish', 'media:write'] } }));
    for (const [m, p] of [['GET', '/export'], ['GET', '/backups'], ['POST', '/restore'], ['POST', '/restore/preview']]) {
      const r = await A.call(handlePublicApi, m, '/api/v1' + p, { headers: { Authorization: `Bearer ${k.token}`, 'Content-Type': 'application/json' }, body: m === 'POST' ? {} : undefined });
      expect([404, 405], `${m} ${p}`).toContain(r.status);
    }
    const asAdmin = await A.call(handleAdminApi, 'GET', '/api/admin/backups', { headers: { ...X, Authorization: `Bearer ${k.token}` } }); expect(asAdmin.status).toBe(401);
  });
  it('is fail-closed when Access is not configured', async () => {
    const u = await makeEnv({ vars: { ADMIN_EMAILS: '' } }); const r = await u.call(handleAdminApi, 'POST', '/api/admin/restore', { token: await u.access.sign(), headers: X, body: { backup: {} } }); expect(r.status).toBe(503);
  });
  it('restored sitemap and listing reflect only published restored articles', async () => {
    await seed(adminA); await adminB('POST', '/restore', { body: { backup: await exportOf() } });
    const xml = await (await blogSitemap(new Request('https://toolhub.test/sitemap-blog.xml'), B.env)).text(); expect(xml).not.toContain('draft-two'); expect(xml).not.toContain('live-renamed'); // live-renamed is noindex
  });
});
