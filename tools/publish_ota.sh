#!/usr/bin/env bash
# 把 ota/、downloads/ 和下载页发布到 Netlify 的稳定别名 ota。
# 用法：tools/publish_ota.sh "更新说明"
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
STAGE="$ROOT/.netlify/ota-site"
SITE_ID="${NETLIFY_OTA_SITE_ID:-24c49d39-8bfc-4f83-866b-d3f06acb7f3b}"

rm -rf "$STAGE"
mkdir -p "$STAGE"
cp -a "$ROOT/ota" "$STAGE/ota"
if [ -d "$ROOT/downloads" ]; then
  cp -a "$ROOT/downloads" "$STAGE/downloads"
fi
cp "$ROOT/download.html" "$STAGE/download.html"
cat >"$STAGE/_headers" <<'EOF'
/ota/manifest.json
  Cache-Control: no-cache, max-age=0, must-revalidate
/ota/files/*
  Cache-Control: public, max-age=31536000, immutable
/downloads/*
  Cache-Control: public, max-age=31536000, immutable
  Content-Disposition: attachment
EOF
cat >"$STAGE/index.html" <<'EOF'
<!doctype html>
<html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>题脉 · 下载</title><meta http-equiv="refresh" content="0;url=download.html"></head><body><a href="download.html">下载题脉</a></body></html>
EOF

cd "$ROOT"
npx --yes netlify-cli@latest deploy --dir="$STAGE" --site="$SITE_ID" --alias=ota --no-build \
  --message="${1:-OTA update}" | tail -15
