-- Offers / promotions, managed from the admin panel.
CREATE TABLE IF NOT EXISTS offers (
  id         TEXT PRIMARY KEY,
  title      TEXT NOT NULL,                  -- "Diwali Weekend Offer"
  details    TEXT NOT NULL DEFAULT '',       -- one-line description shown to customers
  code       TEXT NOT NULL DEFAULT '',       -- optional promo code (uppercase); empty = applies automatically
  kind       TEXT NOT NULL DEFAULT 'percent',-- percent | flat
  value      INTEGER NOT NULL,               -- % off, or ₹ off
  scope      TEXT NOT NULL DEFAULT 'all',    -- all | category | car
  target     TEXT NOT NULL DEFAULT '',       -- category name or car id
  min_days   INTEGER NOT NULL DEFAULT 0,     -- minimum rental length in days (0 = any)
  starts_on  TEXT NOT NULL DEFAULT '',       -- YYYY-MM-DD (India time), empty = now
  ends_on    TEXT NOT NULL DEFAULT '',       -- YYYY-MM-DD inclusive, empty = no end
  banner     INTEGER NOT NULL DEFAULT 1,     -- show in the site-wide banner and on the Offers page
  active     INTEGER NOT NULL DEFAULT 1,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS offers_active ON offers (active, sort_order);
