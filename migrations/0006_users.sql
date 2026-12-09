-- Admin user accounts (email + password), replacing the single ADMIN_PASSWORD.
CREATE TABLE IF NOT EXISTS users (
  id            TEXT PRIMARY KEY,
  email         TEXT NOT NULL UNIQUE,            -- lowercase
  name          TEXT NOT NULL DEFAULT '',
  role          TEXT NOT NULL DEFAULT 'staff',   -- owner | staff
  password_hash TEXT NOT NULL DEFAULT '',        -- pbkdf2$iterations$salt$hash
  active        INTEGER NOT NULL DEFAULT 1,
  created_at    TEXT NOT NULL DEFAULT (datetime('now')),
  last_login    TEXT NOT NULL DEFAULT ''
);

-- One-time links: setup (first owner / recovery), invite (new user), reset (new password).
-- Only a SHA-256 of the token is stored.
CREATE TABLE IF NOT EXISTS user_tokens (
  token_hash TEXT PRIMARY KEY,
  kind       TEXT NOT NULL,                      -- setup | invite | reset
  email      TEXT NOT NULL DEFAULT '',
  name       TEXT NOT NULL DEFAULT '',
  role       TEXT NOT NULL DEFAULT 'staff',
  user_id    TEXT NOT NULL DEFAULT '',
  expires_at INTEGER NOT NULL,                   -- unix seconds
  created_by TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

-- Server-side secrets that are never sent to the browser (e.g. the session signing key).
CREATE TABLE IF NOT EXISTS secrets (
  name  TEXT PRIMARY KEY,
  value TEXT NOT NULL
);
