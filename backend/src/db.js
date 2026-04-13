const Database = require("better-sqlite3");
const path = require("path");
const fs = require("fs");

const dbDir = path.dirname(process.env.DB_PATH || "./data/driftlens.db");
if (!fs.existsSync(dbDir)) fs.mkdirSync(dbDir, { recursive: true });

const db = new Database(process.env.DB_PATH || "./data/driftlens.db");

db.pragma("journal_mode = WAL");
db.pragma("foreign_keys = ON");

db.exec(`
  CREATE TABLE IF NOT EXISTS users (
    id TEXT PRIMARY KEY,
    github_id INTEGER UNIQUE,
    username TEXT NOT NULL,
    avatar_url TEXT,
    access_token TEXT,
    created_at TEXT DEFAULT (datetime('now')),
    updated_at TEXT DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS repos (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL REFERENCES users(id),
    github_repo TEXT NOT NULL,
    branch TEXT DEFAULT 'master',
    label TEXT,
    canonical_path TEXT NOT NULL DEFAULT 'values.yaml',
    created_at TEXT DEFAULT (datetime('now')),
    UNIQUE(user_id, github_repo, canonical_path)
  );

  CREATE TABLE IF NOT EXISTS customers (
    id TEXT PRIMARY KEY,
    repo_id TEXT NOT NULL REFERENCES repos(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    source_type TEXT NOT NULL DEFAULT 'github',
    github_repo TEXT,
    branch TEXT,
    values_path TEXT,
    manual_content TEXT,
    created_at TEXT DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS snapshots (
    id TEXT PRIMARY KEY,
    customer_id TEXT NOT NULL REFERENCES customers(id) ON DELETE CASCADE,
    diff_json TEXT NOT NULL,
    drift_score INTEGER,
    commit_sha TEXT,
    created_at TEXT DEFAULT (datetime('now'))
  );
`);

module.exports = db;
