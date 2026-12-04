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
branch=main; [ "${1:-}" = --preview ] && branch=preview
npx -y wrangler@4 pages deploy "$out" --project-name danosaur --branch "$branch" \
  --commit-hash "$(git rev-parse HEAD)" --commit-message "$(git log -1 --format=%s)"
