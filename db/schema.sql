-- D1 database "danosaur-contact": a backup copy of every contact-form message,
-- saved before the site says "sent". delivered = 'sheet' | 'form' | NULL (not
-- delivered: check here!). Apply with:
--   npx wrangler d1 execute danosaur-contact --remote --file db/schema.sql
CREATE TABLE IF NOT EXISTS messages (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  received_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now')),
  name TEXT NOT NULL,
  email TEXT NOT NULL,
  message TEXT NOT NULL,
  location TEXT,
  device TEXT,
  delivered TEXT,
  delivered_at TEXT
);

-- App opens (functions/api/hit.js): how many visits opened each app, per day.
-- via = 'click' (opened on the site) | 'link' (arrived on a link like /#resume or /work);
-- mobile = 1 for phone-sized screens. Daily totals only, nothing about visitors.
CREATE TABLE IF NOT EXISTS app_opens (
  day TEXT NOT NULL,
  app TEXT NOT NULL,
  via TEXT NOT NULL,
  mobile INTEGER NOT NULL,
  opens INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (day, app, via, mobile)
);
