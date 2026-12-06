#!/usr/bin/env bash
# Builds the app and commits the static output to the root of the gh-pages branch.
# The Angular source (app/), MIGRATION_NOTES.md, LICENSE and README.md stay on the branch;
# everything else at the root is replaced by the build output.
#
# Usage: app/scripts/deploy-gh-pages.sh [--push]
set -euo pipefail

APP_DIR="$(cd "$(dirname "$0")/.." && pwd)"
REPO_DIR="$(git -C "$APP_DIR" rev-parse --show-toplevel)"
BRANCH=gh-pages
KEEP=(.git app MIGRATION_NOTES.md LICENSE README.md .gitignore)

cd "$APP_DIR"
npm ci 2>/dev/null || npm install
npm run lint
npm run test:ci
npm run build:gh-pages
OUT="$APP_DIR/dist/transcoderng/browser"

WORKTREE="$(mktemp -d)"
trap 'git -C "$REPO_DIR" worktree remove --force "$WORKTREE" >/dev/null 2>&1 || true' EXIT
git -C "$REPO_DIR" worktree add "$WORKTREE" "$BRANCH"

cd "$WORKTREE"
# Remove everything at the root except the kept entries.
for entry in * .[!.]*; do
  [[ -e "$entry" ]] || continue
  skip=false
  for k in "${KEEP[@]}"; do [[ "$entry" == "$k" ]] && skip=true; done
  if ! $skip; then
    git rm -rq --ignore-unmatch -- "$entry"
    rm -rf -- "$entry"
  fi
done
cp -a "$OUT"/. "$WORKTREE"/
git add -A
SRC_SHA="$(git -C "$REPO_DIR" rev-parse --short HEAD)"
git commit -m "Deploy Angular build from ${SRC_SHA}" || { echo "Nothing to deploy"; exit 0; }
git log --stat -1 | head -40

if [[ "${1:-}" == "--push" ]]; then
  git push origin "$BRANCH"
fi
