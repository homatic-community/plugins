#!/usr/bin/env bash
# fetch-index.sh <channel> <dir>: the current public index of a channel into <dir>, or "none" on stdout if the
# channel has never been published (404). Anonymous GET; verification happens in the registry scripts.
set -euo pipefail
channel=$1 dir=$2
base="https://plugins.homatic.app/registry/${channel}"
mkdir -p "$dir"
code=$(curl -sS -o "$dir/index.json" -w '%{http_code}' "$base/index.json")
if [ "$code" = 404 ]; then rm -rf "$dir"; echo none; exit 0; fi
[ "$code" = 200 ] || { echo "index.json: HTTP $code" >&2; exit 1; }
curl -fsS -o "$dir/index.json.sig" "$base/index.json.sig"
echo "$dir"
