#!/bin/sh
# Builds into /tmp so nothing is written to the source folder.
set -eu
ROOT=$(cd "$(dirname "$0")" && pwd)
BUILD=${BUILD_DIR:-/tmp/disco_questionnaire}
OUT="$BUILD/dist"

mkdir -p "$BUILD"
cp "$ROOT/package.json" "$BUILD/package.json"
(cd "$BUILD" && npm install --no-audit --no-fund --silent)

rm -rf "$OUT"
"$BUILD/node_modules/.bin/tsc" -p "$ROOT/tsconfig.json" --outDir "$OUT/js"
cp -r "$ROOT/public/." "$OUT/"
echo "Built to $OUT"
