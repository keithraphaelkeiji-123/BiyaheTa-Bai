#!/usr/bin/env bash
# Publishes a game to GitHub Pages (branch gh-pages) without touching the other game.
#   COLOR PANIC  -> the site root            (from the docs/ folder of branch claude/color-panic)
#   LOST ISLAND  -> the lost-island/ folder  (from lostisland/web/)
#   DRIFT CITY   -> the drift-city/ folder   (from driftcity/web/)
# Usage (from the repository root):  bash lostisland/tools/publish-pages.sh lostisland|colorpanic|driftcity
set -euo pipefail
GAME="${1:?say which game: lostisland, colorpanic or driftcity}"
ROOT="$(git rev-parse --show-toplevel)"
WT="$(mktemp -d)/gh-pages"
git -C "$ROOT" fetch -q origin gh-pages
git -C "$ROOT" worktree add -q "$WT" origin/gh-pages
trap 'git -C "$ROOT" worktree remove --force "$WT" >/dev/null 2>&1 || true' EXIT

case "$GAME" in
  lostisland)
    rm -rf "$WT/lost-island" && mkdir -p "$WT/lost-island"
    cp -R "$ROOT/lostisland/web/." "$WT/lost-island/"
    MSG="Publish LOST ISLAND (lost-island/)";;
  driftcity)
    rm -rf "$WT/drift-city" && mkdir -p "$WT/drift-city"
    cp -R "$ROOT/driftcity/web/." "$WT/drift-city/"
    MSG="Publish DRIFT CITY (drift-city/)";;
  colorpanic)
    SRC="$ROOT/docs"; [ -f "$SRC/index.html" ] || { echo "run: node colorpanic/tools/build-web.js first"; exit 1; }
    # replace everything at the root except the other game's folder
    find "$WT" -mindepth 1 -maxdepth 1 ! -name '.git' ! -name 'lost-island' ! -name 'drift-city' -exec rm -rf {} +
    cp -R "$SRC/." "$WT/"
    rm -rf "$WT/.surge" "$WT/CNAME"
    MSG="Publish COLOR PANIC (site root)";;
  *) echo "unknown game: $GAME"; exit 1;;
esac

cd "$WT"
git add -A
if git diff --cached --quiet; then echo "nothing changed"; exit 0; fi
git commit -q -m "$MSG" ${TRAILER:+-m "$TRAILER"}
for i in 1 2 3 4; do git push -q origin HEAD:gh-pages && break; sleep $((i * 2)); done
echo "published: $MSG"
