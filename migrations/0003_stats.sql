-- Privacy-friendly analytics: daily counters only (no cookies, no IP addresses, no personal data).
CREATE TABLE IF NOT EXISTS stats (
  day    TEXT NOT NULL,              -- YYYY-MM-DD, India time
  metric TEXT NOT NULL,              -- session | pageview | car_view | book_open | book_send | whatsapp | call | contact_send
  item   TEXT NOT NULL DEFAULT '',   -- page path or car id
  source TEXT NOT NULL DEFAULT 'direct', -- campaign: "utm_source / utm_campaign", "google / organic", "direct", ...
  count  INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (day, metric, item, source)
);
CREATE INDEX IF NOT EXISTS stats_day_metric ON stats (day, metric);
CREATE INDEX IF NOT EXISTS stats_source_day ON stats (source, day);
