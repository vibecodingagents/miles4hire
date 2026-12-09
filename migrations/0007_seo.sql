-- Editable SEO: per-car title, description and photo alt text; per-page title and description.
ALTER TABLE cars ADD COLUMN seo_title TEXT NOT NULL DEFAULT '';
ALTER TABLE cars ADD COLUMN seo_description TEXT NOT NULL DEFAULT '';
ALTER TABLE cars ADD COLUMN image_alt TEXT NOT NULL DEFAULT '';
CREATE TABLE IF NOT EXISTS page_seo (
  page        TEXT PRIMARY KEY,
  title       TEXT NOT NULL DEFAULT '',
  description TEXT NOT NULL DEFAULT '',
  updated_at  TEXT NOT NULL DEFAULT (datetime('now'))
);
