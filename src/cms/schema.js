// D1 schema. Every statement is idempotent, so "Set up database" in the admin dashboard can be pressed any number of times.
export const SCHEMA_VERSION = 3;
export const SCHEMA = [
  `CREATE TABLE IF NOT EXISTS schema_info (key TEXT PRIMARY KEY, value TEXT NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS authors (id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL, slug TEXT NOT NULL UNIQUE, bio TEXT NOT NULL DEFAULT '', website TEXT NOT NULL DEFAULT '', avatar_media_id INTEGER, created_at TEXT NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS categories (id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL, slug TEXT NOT NULL UNIQUE, description TEXT NOT NULL DEFAULT '', created_at TEXT NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS tags (id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL, slug TEXT NOT NULL UNIQUE)`,
  `CREATE TABLE IF NOT EXISTS media (id INTEGER PRIMARY KEY AUTOINCREMENT, r2_key TEXT NOT NULL UNIQUE, filename TEXT NOT NULL, mime TEXT NOT NULL, size INTEGER NOT NULL, alt TEXT NOT NULL DEFAULT '', width INTEGER, height INTEGER, created_at TEXT NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS media_data (r2_key TEXT PRIMARY KEY, data BLOB NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS articles (id INTEGER PRIMARY KEY AUTOINCREMENT, slug TEXT NOT NULL UNIQUE, title TEXT NOT NULL, excerpt TEXT NOT NULL DEFAULT '', content_html TEXT NOT NULL DEFAULT '', content_md TEXT NOT NULL DEFAULT '',
    status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','published')), published_at TEXT, created_at TEXT NOT NULL, updated_at TEXT NOT NULL,
    author_id INTEGER, category_id INTEGER, featured_media_id INTEGER, image_alt TEXT NOT NULL DEFAULT '', seo_title TEXT NOT NULL DEFAULT '', meta_description TEXT NOT NULL DEFAULT '',
    focus_keyword TEXT NOT NULL DEFAULT '', canonical_url TEXT NOT NULL DEFAULT '', og_title TEXT NOT NULL DEFAULT '', og_description TEXT NOT NULL DEFAULT '',
    robots_index INTEGER NOT NULL DEFAULT 1, related_tools TEXT NOT NULL DEFAULT '[]', word_count INTEGER NOT NULL DEFAULT 0, source TEXT NOT NULL DEFAULT 'admin')`,
  `CREATE INDEX IF NOT EXISTS idx_articles_public ON articles (status, published_at)`,
  `CREATE INDEX IF NOT EXISTS idx_articles_category ON articles (category_id)`,
  `CREATE INDEX IF NOT EXISTS idx_articles_author ON articles (author_id)`,
  `CREATE TABLE IF NOT EXISTS article_tags (article_id INTEGER NOT NULL, tag_id INTEGER NOT NULL, PRIMARY KEY (article_id, tag_id))`,
  `CREATE INDEX IF NOT EXISTS idx_article_tags_tag ON article_tags (tag_id)`,
  `CREATE TABLE IF NOT EXISTS slug_history (slug TEXT PRIMARY KEY, article_id INTEGER NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS api_keys (id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL, prefix TEXT NOT NULL, key_hash TEXT NOT NULL UNIQUE, scopes TEXT NOT NULL, created_at TEXT NOT NULL, created_by TEXT NOT NULL DEFAULT '', last_used_at TEXT, revoked_at TEXT)`,
  `CREATE TABLE IF NOT EXISTS rate_limits (bucket TEXT NOT NULL, window INTEGER NOT NULL, count INTEGER NOT NULL, PRIMARY KEY (bucket, window))`,
  `CREATE TABLE IF NOT EXISTS audit_log (id INTEGER PRIMARY KEY AUTOINCREMENT, at TEXT NOT NULL, actor TEXT NOT NULL, action TEXT NOT NULL, target TEXT NOT NULL DEFAULT '')`,
  `CREATE TABLE IF NOT EXISTS backups (id INTEGER PRIMARY KEY AUTOINCREMENT, created_at TEXT NOT NULL, created_by TEXT NOT NULL DEFAULT '', reason TEXT NOT NULL DEFAULT '', size INTEGER NOT NULL DEFAULT 0, articles INTEGER NOT NULL DEFAULT 0, parts INTEGER NOT NULL DEFAULT 1)`,
  `CREATE TABLE IF NOT EXISTS backup_parts (backup_id INTEGER NOT NULL, seq INTEGER NOT NULL, data TEXT NOT NULL, PRIMARY KEY (backup_id, seq))`,
  `CREATE TABLE IF NOT EXISTS settings (key TEXT PRIMARY KEY, value TEXT NOT NULL, updated_at TEXT NOT NULL, updated_by TEXT NOT NULL DEFAULT '')`,
  `INSERT OR REPLACE INTO schema_info (key, value) VALUES ('version', '${SCHEMA_VERSION}')`,
];
export async function ensureSchema(db) { await db.batch(SCHEMA.map((s) => db.prepare(s))); return SCHEMA_VERSION; }
