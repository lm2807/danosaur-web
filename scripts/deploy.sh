#!/bin/bash
# Deploy DanOSaur to Cloudflare Pages (project "danosaur", account lm2807).
# Uploads only committed files (git archive), so local test pages and
# uncommitted edits never go live. Pass --preview to deploy a preview branch.
set -euo pipefail
cd "$(dirname "$0")/.."
if [ -n "$(git status --porcelain --untracked-files=no)" ]; then
  echo "Commit your changes first; deploy ships HEAD only." >&2; exit 1
fi
out=$(mktemp -d)
trap 'rm -rf "$out"' EXIT
git archive HEAD | tar -x -C "$out"
# functions/ is compiled from the repo (wrangler reads ./functions), not served.
rm -rf "$out/scripts" "$out/functions" "$out/apps-script" "$out/.github" "$out/README.md" "$out/.gitignore"
# Cloudflare tells browsers to cache CSS and JS for 4 hours (the zone's Browser Cache TTL),
# but never the page itself. Stamping each CSS/JS link with the commit makes browsers fetch
# fresh copies after a deploy, so a new page never runs with an old stylesheet or script.
v=$(git rev-parse --short HEAD)
sed -i.bak -E "s#(href|src)=\"((css|js)/[^\"?]+\.(css|js))\"#\1=\"\2?v=$v\"#g" "$out/index.html" && rm "$out/index.html.bak"
grep -q "danos.css?v=$v" "$out/index.html" || { echo "Couldn't stamp index.html" >&2; exit 1; }
branch=main; [ "${1:-}" = --preview ] && branch=preview
npx -y wrangler@4 pages deploy "$out" --project-name danosaur --branch "$branch" \
  --commit-hash "$(git rev-parse HEAD)" --commit-message "$(git log -1 --format=%s)"
