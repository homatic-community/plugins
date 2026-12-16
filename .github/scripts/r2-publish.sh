#!/usr/bin/env bash
# Uploads a signed publish/ directory to R2 under registry/<channel>/ (and catalog pages, if site/ exists).
#   publish/index.json, publish/index.json.sig
#   publish/plugins/<id>/<version>/plugin.tgz(.sig)   immutable: never overwritten (a retry with the same bytes is ok)
#   site/<id>/index.html                              catalog pages (prod only)
# Env: CHANNEL, R2_ACCOUNT_ID, R2_BUCKET, AWS_ACCESS_KEY_ID, AWS_SECRET_ACCESS_KEY (a token scoped to the bucket).
set -euo pipefail
: "${CHANNEL:?}" "${R2_ACCOUNT_ID:?}" "${R2_BUCKET:?}"
case "$CHANNEL" in staging|prod) ;; *) echo "bad channel"; exit 1 ;; esac
export AWS_DEFAULT_REGION=auto AWS_REQUEST_CHECKSUM_CALCULATION=when_required AWS_RESPONSE_CHECKSUM_VALIDATION=when_required
endpoint="https://${R2_ACCOUNT_ID}.r2.cloudflarestorage.com"
prefix="registry/${CHANNEL}"

put() { # put <file> <key> <content-type> <cache-control> [immutable]
  local file=$1 key=$2 type=$3 cache=$4 immutable=${5:-}
  if [ -n "$immutable" ]; then
    if aws s3api put-object --endpoint-url "$endpoint" --bucket "$R2_BUCKET" --key "$key" --body "$file" \
         --content-type "$type" --cache-control "$cache" --if-none-match '*' >/dev/null 2>err.txt; then
      echo "uploaded $key"
    elif grep -q PreconditionFailed err.txt; then
      aws s3api get-object --endpoint-url "$endpoint" --bucket "$R2_BUCKET" --key "$key" existing.bin >/dev/null
      if cmp -s existing.bin "$file"; then echo "already there (same bytes): $key"; else echo "::error::$key exists with other bytes"; exit 1; fi
    else
      cat err.txt; exit 1
    fi
  else
    aws s3api put-object --endpoint-url "$endpoint" --bucket "$R2_BUCKET" --key "$key" --body "$file" \
      --content-type "$type" --cache-control "$cache" >/dev/null
    echo "uploaded $key"
  fi
}

# Artifacts first, then the index that points at them.
if [ -d publish/plugins ]; then
  while IFS= read -r f; do
    rel=${f#publish/}
    case "$rel" in
      *.tgz) put "$f" "$prefix/$rel" application/gzip "public, max-age=31536000, immutable" immutable ;;
      *.sig) put "$f" "$prefix/$rel" application/json "public, max-age=31536000, immutable" immutable ;;
    esac
  done < <(find publish/plugins -type f | sort)
fi
put publish/index.json.sig "$prefix/index.json.sig" application/json "no-cache"
put publish/index.json "$prefix/index.json" application/json "no-cache"

if [ -d site ]; then
  while IFS= read -r f; do
    rel=${f#site/}
    case "$rel" in
      *.html) put "$f" "$rel" "text/html; charset=utf-8" "public, max-age=300" ;;
      *.css) put "$f" "$rel" text/css "public, max-age=300" ;;
    esac
  done < <(find site -type f | sort)
fi
