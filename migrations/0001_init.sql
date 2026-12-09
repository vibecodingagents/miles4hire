-- Miles4Hire database schema
CREATE TABLE IF NOT EXISTS cars (
  id           TEXT PRIMARY KEY,
  name         TEXT NOT NULL,
  category     TEXT NOT NULL,
  seats        INTEGER NOT NULL DEFAULT 5,
  fuel         TEXT NOT NULL,
  transmission TEXT NOT NULL,
  price_12h    INTEGER NOT NULL,
  price_24h    INTEGER NOT NULL,
  price_5d     INTEGER NOT NULL,
  price_10d    INTEGER NOT NULL,
  badge        TEXT NOT NULL DEFAULT '',
  is_pick      INTEGER NOT NULL DEFAULT 0,
  image        TEXT NOT NULL DEFAULT '',
  active       INTEGER NOT NULL DEFAULT 1,
  sort_order   INTEGER NOT NULL DEFAULT 0,
  created_at   TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at   TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS cars_sort ON cars (active, sort_order);

-- Editable option lists and site settings (JSON values)
CREATE TABLE IF NOT EXISTS settings (
  key   TEXT PRIMARY KEY,
  value TEXT NOT NULL
);

-- Failed admin logins, for brute-force protection
CREATE TABLE IF NOT EXISTS login_attempts (
  ip           TEXT PRIMARY KEY,
  failures     INTEGER NOT NULL DEFAULT 0,
  window_start INTEGER NOT NULL
);
