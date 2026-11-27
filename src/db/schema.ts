import { integer, sqliteTable, text } from "drizzle-orm/sqlite-core";

export const articles = sqliteTable("articles", {
  id: text("id").primaryKey(),
  title: text("title").notNull(),
  category: text("category").notNull(),
  tags: text("tags").notNull(),
  url: text("url").notNull(),
  currentVersionId: text("current_version_id").notNull(),
  visitCount: integer("visit_count").notNull().default(0),
});

export const articleVersions = sqliteTable("article_versions", {
  id: text("id").primaryKey(),
  articleId: text("article_id").notNull(),
  body: text("body").notNull(),
  createdAt: text("created_at").notNull(),
  previousVersionId: text("previous_version_id"),
  userId: integer("user_id"),
});

export const sections = sqliteTable("sections", {
  id: text("id").primaryKey(),
  articleId: text("article_id").notNull(),
  versionId: text("version_id").notNull(),
  heading: text("heading").notNull(),
  text: text("text").notNull(),
  position: integer("position").notNull(),
});

export const reviewDecisions = sqliteTable("review_decisions", {
  id: text("id").primaryKey(),
  proposalId: text("proposal_id").notNull().unique(),
  outcome: text("outcome").notNull(),
  reason: text("reason"),
  keptBody: text("kept_body"),
  proposedBody: text("proposed_body"),
  userId: integer("user_id"),
});

export const schemaSql = `
CREATE TABLE IF NOT EXISTS articles (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  category TEXT NOT NULL,
  tags TEXT NOT NULL,
  url TEXT NOT NULL,
  current_version_id TEXT NOT NULL,
  visit_count INTEGER NOT NULL DEFAULT 0
);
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
  created_at TEXT NOT NULL,
  previous_version_id TEXT,
  user_id INTEGER
);
CREATE TABLE IF NOT EXISTS sections (
  id TEXT PRIMARY KEY,
  article_id TEXT NOT NULL,
  version_id TEXT NOT NULL,
  heading TEXT NOT NULL,
  text TEXT NOT NULL,
  position INTEGER NOT NULL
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
  retry_user_id INTEGER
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
  article_key TEXT NOT NULL GENERATED ALWAYS AS (coalesce(article_id, title, '')) STORED,
  UNIQUE (product_change_id, article_key, action)
);
CREATE TABLE IF NOT EXISTS review_decisions (
  id TEXT PRIMARY KEY,
  proposal_id TEXT NOT NULL UNIQUE,
  outcome TEXT NOT NULL,
  reason TEXT,
  kept_body TEXT,
  proposed_body TEXT,
  user_id INTEGER
);
CREATE TABLE IF NOT EXISTS knowledge_gaps (
  id TEXT PRIMARY KEY,
  question TEXT NOT NULL,
  created_at TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'open',
  kind TEXT NOT NULL DEFAULT 'unspecified',
  user_id INTEGER,
  status_user_id INTEGER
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
  user_id INTEGER
);
`;
