#!/usr/bin/env bash
# Checks a running stack against the real Wikipedia. Usage: scripts/smoke_test.sh [base-url]
set -euo pipefail
base="${1:-http://localhost:3000}"

check() { # name, path, jq condition
  local body
  body=$(curl -sS --max-time 120 "$base$2")
  if jq -e "$3" >/dev/null <<<"$body"; then
    echo "ok    $1"
  else
    echo "FAIL  $1: $(head -c 400 <<<"$body")"
    exit 1
  fi
}

curl -fsS "$base/" | grep -q '<div id="root">' && echo "ok    page"
check "random pair" "/api/challenge" '.start.title != .target.title and (.start.title | length > 0)'
check "search" "/api/search?q=banan" 'any(.[]; .title == "Banana")'
check "topic follows redirects" "/api/topic?title=ISS" '.title | length > 0'
check "article has in-game links" "/api/article?title=Banana" '.title == "Banana" and (.html | contains("data-wiki=\"India\"")) and (.html | contains("<script") | not)'
check "article follows redirects" "/api/article?title=USA" '.title == "United States"'
check "missing article" "/api/article?title=Zzqxv%20not%20a%20page" '.status == 404 and (.detail | length > 0)'
check "route" "/api/route?from=Banana&to=Moon" '(.titles | length >= 2) and .titles[0] == "Banana" and .titles[-1] == "Moon"'
