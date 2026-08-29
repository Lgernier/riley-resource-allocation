#!/usr/bin/env bash
# Build frontend into Backend/static for all-in-one deploy
set -euo pipefail
ROOT="$(cd "$(dirname "$0")" && pwd)"
cd "$ROOT/Frontend"
npm ci
npm run build
mkdir -p "$ROOT/Backend/static"
rm -rf "$ROOT/Backend/static/"*
cp -r "$ROOT/Frontend/dist/"* "$ROOT/Backend/static/"
echo "Frontend copied to Backend/static"
