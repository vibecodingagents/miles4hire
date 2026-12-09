-- 30-day (monthly) price. 0 = not set: the site shows "On request" and estimates from the 10-day rate.
ALTER TABLE cars ADD COLUMN price_30d INTEGER NOT NULL DEFAULT 0;
