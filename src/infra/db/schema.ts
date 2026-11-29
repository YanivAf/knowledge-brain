export const schemaSql = `
CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  username TEXT NOT NULL COLLATE NOCASE UNIQUE,
  side TEXT NOT NULL,
  token TEXT NOT NULL UNIQUE
);
CREATE TABLE IF NOT EXISTS article_versions (
  id TEXT PRIMARY KEY,
  article_id TEXT NOT NULL,
  body TEXT NOT NULL,
  category TEXT NOT NULL,
  tags TEXT NOT NULL,
  created_at TEXT NOT NULL,
  previous_version_id TEXT,
  user_id INTEGER,
  FOREIGN KEY (article_id) REFERENCES articles(id) DEFERRABLE INITIALLY DEFERRED,
  FOREIGN KEY (previous_version_id) REFERENCES article_versions(id),
  FOREIGN KEY (user_id) REFERENCES users(id)
);
CREATE TABLE IF NOT EXISTS articles (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  category TEXT NOT NULL,
  tags TEXT NOT NULL,
  url TEXT NOT NULL,
  current_version_id TEXT NOT NULL,
  visit_count INTEGER NOT NULL DEFAULT 0,
  FOREIGN KEY (current_version_id) REFERENCES article_versions(id) DEFERRABLE INITIALLY DEFERRED
);
CREATE VIRTUAL TABLE IF NOT EXISTS sections_fts USING fts5(
  section_id UNINDEXED,
  article_id UNINDEXED,
  version_id UNINDEXED,
  heading,
  text,
  title,
  category,
  tags
);
CREATE TABLE IF NOT EXISTS product_changes (
  id TEXT PRIMARY KEY,
  source TEXT NOT NULL,
  title TEXT NOT NULL,
  change_type TEXT NOT NULL,
  plans_affected TEXT NOT NULL DEFAULT '',
  description TEXT NOT NULL,
  published_at TEXT,
  status TEXT NOT NULL,
  user_id INTEGER,
  retry_user_id INTEGER,
  FOREIGN KEY (user_id) REFERENCES users(id),
  FOREIGN KEY (retry_user_id) REFERENCES users(id)
);
CREATE TABLE IF NOT EXISTS proposals (
  id TEXT PRIMARY KEY,
  product_change_id TEXT NOT NULL,
  article_id TEXT,
  title TEXT,
  action TEXT NOT NULL,
  why TEXT NOT NULL,
  proposed_body TEXT NOT NULL,
  base_version_id TEXT,
  reviewer_notes TEXT,
  reviewer_user_id INTEGER,
  article_key TEXT NOT NULL GENERATED ALWAYS AS (coalesce(article_id, title, '')) STORED,
  UNIQUE (product_change_id, article_key, action),
  FOREIGN KEY (product_change_id) REFERENCES product_changes(id),
  FOREIGN KEY (article_id) REFERENCES articles(id),
  FOREIGN KEY (base_version_id) REFERENCES article_versions(id),
  FOREIGN KEY (reviewer_user_id) REFERENCES users(id)
);
CREATE TABLE IF NOT EXISTS review_decisions (
  id TEXT PRIMARY KEY,
  proposal_id TEXT NOT NULL UNIQUE,
  outcome TEXT NOT NULL,
  reason TEXT,
  kept_body TEXT,
  proposed_body TEXT,
  user_id INTEGER,
  FOREIGN KEY (proposal_id) REFERENCES proposals(id),
  FOREIGN KEY (user_id) REFERENCES users(id)
);
CREATE TABLE IF NOT EXISTS knowledge_gaps (
  id TEXT PRIMARY KEY,
  question TEXT NOT NULL,
  created_at TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'open',
  kind TEXT NOT NULL DEFAULT 'unspecified',
  user_id INTEGER,
  status_user_id INTEGER,
  FOREIGN KEY (user_id) REFERENCES users(id),
  FOREIGN KEY (status_user_id) REFERENCES users(id)
);
CREATE TABLE IF NOT EXISTS learning_pins (
  change_type TEXT NOT NULL,
  action TEXT NOT NULL,
  effect TEXT NOT NULL,
  PRIMARY KEY (change_type, action)
);
CREATE TABLE IF NOT EXISTS learning_note (
  id TEXT PRIMARY KEY,
  body TEXT NOT NULL,
  revision INTEGER NOT NULL DEFAULT 0,
  user_id INTEGER,
  FOREIGN KEY (user_id) REFERENCES users(id)
);
`;
