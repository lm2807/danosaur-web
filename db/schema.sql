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
