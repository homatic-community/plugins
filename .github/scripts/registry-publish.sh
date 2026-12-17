#!/usr/bin/env bash
# Uploads a signed publish/ directory through the registry Worker (registry/worker) under registry/<channel>/,
# plus catalog pages from site/ (prod only; the staging token can't write them).
#   publish/plugins/<id>/<version>/plugin.tgz(.sig)   write-once (the Worker refuses other bytes; retries are fine)
#   publish/index.json.sig, publish/index.json        after the artifacts they point at
# Env: CHANNEL (staging|prod), REGISTRY_UPLOAD_TOKEN (the channel's token, from its GitHub environment),
#      SITE_ONLY=true: only the catalog pages from site/ (prod; the catalog workflow), no publish/ needed.
set -euo pipefail
: "${CHANNEL:?}" "${REGISTRY_UPLOAD_TOKEN:?}"
case "$CHANNEL" in staging|prod) ;; *) echo "bad channel"; exit 1 ;; esac
SITE_ONLY=${SITE_ONLY:-false}
if [ "$SITE_ONLY" = true ]; then
  [ "$CHANNEL" = prod ] && [ -f site/index.html ] || { echo "::error::SITE_ONLY needs CHANNEL=prod and site/"; exit 1; }
fi
base="https://plugins.homatic.app"

put() { # put <file> <key>
  local code
  code=$(curl -sS -o /tmp/put.out -w '%{http_code}' -X PUT --data-binary "@$1" \
    -H "Authorization: Bearer $REGISTRY_UPLOAD_TOKEN" -H "Content-Type: application/octet-stream" "$base/$2")
  case "$code" in
    200|201) echo "$2: $(cat /tmp/put.out)" ;;
    *) echo "::error::$2: HTTP $code $(cat /tmp/put.out)"; exit 1 ;;
  esac
}

if [ "$SITE_ONLY" != true ]; then
  if [ -d publish/plugins ]; then
    while IFS= read -r f; do put "$f" "registry/$CHANNEL/${f#publish/}"; done < <(find publish/plugins -type f \( -name '*.tgz' -o -name '*.sig' \) | sort)
  fi
  put publish/index.json.sig "registry/$CHANNEL/index.json.sig"
  put publish/index.json "registry/$CHANNEL/index.json"
fi

if [ "$CHANNEL" = prod ] && [ -d site ]; then
  while IFS= read -r f; do put "$f" "${f#site/}"; done < <(find site -type f \( -name '*.html' -o -name '*.css' -o -name '*.js' \) | sort)
fi
