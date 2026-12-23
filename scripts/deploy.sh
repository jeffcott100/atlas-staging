#!/bin/bash
# Stamp a fresh version on every local asset URL + version.json, commit, push.
# Usage: scripts/deploy.sh "commit message"
set -e
cd "$(dirname "$0")/.."
# Guard: Western Sahara (SAH) is a territory and must never count as a country.
grep -q "NOCOUNT = new Set(\[[^]]*'SAH'" app.js || { echo "ABORT: SAH missing from NOCOUNT in app.js"; exit 1; }
V=$(date -u +%Y%m%d%H%M%S)
sed -i -E "s/(\.(css|js|mjs)\?v=)[0-9A-Za-z]+/\1$V/g; s/(name=\"atlas-version\" content=\")[^\"]*/\1$V/" index.html
sed -i -E "s/(\.js\?v=)[0-9A-Za-z]+/\1$V/g" assets/cloud.js
python3 scripts/build-mockup.py
printf '{"v":"%s"}\n' "$V" > version.json
git add -A index.html onboarding-mockup.html version.json "${@:2}"
git commit -q -m "${1:-Deploy $V}" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
~/bin/jeff-push origin HEAD
echo "deployed $V $(git rev-parse --short HEAD)"
