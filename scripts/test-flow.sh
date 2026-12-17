#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
OUT=$(mktemp -d)
trap 'rm -rf "$OUT"' EXIT
TSC=tsc
if [ -f node_modules/typescript/bin/tsc ]; then TSC=./node_modules/.bin/tsc; fi
"$TSC" --strict --skipLibCheck --target ES2022 --module commonjs --outDir "$OUT" src/app/karaoke/karaoke-flow.ts src/app/karaoke/karaoke.fixtures.ts
KARAOKE_TEST_DIR="$OUT" node --test tests/flow.test.cjs
