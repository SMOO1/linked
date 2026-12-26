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

# Daily puzzle: one player gives up, a second wins and beats them.
jar1=$(mktemp) jar2=$(mktemp)
number=$(curl -sS "$base/api/daily" | jq .number)
post() { # cookie jar, action, body
  curl -sS --max-time 120 -b "$1" -c "$1" -H 'Content-Type: application/json' -d "$3" "$base/api/daily/$number/$2"
}
expect() { # name, body, jq condition
  jq -e "$3" >/dev/null <<<"$2" && echo "ok    $1" || { echo "FAIL  $1: $2"; exit 1; }
}
expect "daily starts" "$(post "$jar1" start '{}')" '.elapsed >= 0'
expect "daily give up" "$(post "$jar1" finish '{"moves":[],"gaveUp":true}')" '.gaveUp and .beat == null and .players >= 1'
post "$jar2" start '{}' >/dev/null
expect "daily rejects a fake win" "$(post "$jar2" finish '{"moves":["Not A Link"],"gaveUp":false}')" '.status == 422'
daily=$(curl -sS "$base/api/daily")
route=$(curl -sS --max-time 120 -G "$base/api/route" --data-urlencode "from=$(jq -r .start.title <<<"$daily")" --data-urlencode "to=$(jq -r .target.title <<<"$daily")")
echo "      today's short route: $(jq -c .titles <<<"$route")"
if jq -e '.titles | length > 0' >/dev/null <<<"$route"; then
  expect "daily win is ranked" "$(post "$jar2" finish "$(jq -c '{moves: .titles[1:], gaveUp: false}' <<<"$route")")" '(.gaveUp | not) and .beat > 0 and .players >= 2 and .score == .clickPoints + .timePoints'
  expect "daily remembers the result" "$(curl -sS -b "$jar2" "$base/api/daily")" '.standing.score > 0'
fi
