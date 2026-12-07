#!/bin/bash
# App opens per app (and how people got there) over the last N days (default 30).
# Visits overall are in Cloudflare Web Analytics: dashboard → Workers & Pages → danosaur → Metrics.
set -euo pipefail
days=${1:-30}
npx -y wrangler@4 d1 execute danosaur-contact --remote --command "
  SELECT app,
         SUM(opens) AS opens,
         SUM(CASE WHEN via = 'link' THEN opens ELSE 0 END) AS from_links,
         SUM(CASE WHEN mobile = 1 THEN opens ELSE 0 END) AS on_phones
  FROM app_opens WHERE day >= date('now', '-$days days')
  GROUP BY app ORDER BY opens DESC"
