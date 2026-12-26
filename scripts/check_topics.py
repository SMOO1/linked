#!/usr/bin/env python3
"""Check that every title in topics.txt is a real article. Run after editing the list."""
import json
import pathlib
import sys
import urllib.parse
import urllib.request

path = pathlib.Path(__file__).parent.parent / "backend/src/main/resources/topics.txt"
lines = path.read_text(encoding="utf-8").splitlines()
titles = [line.split("|", 1)[1] for line in lines if line and not line.startswith("#")]
bad = []

for i in range(0, len(titles), 50):
    query = urllib.parse.urlencode({
        "action": "query", "format": "json", "formatversion": "2", "redirects": "1",
        "prop": "pageprops", "ppprop": "disambiguation",
        "titles": "|".join(titles[i:i + 50]),
    })
    request = urllib.request.Request(
        "https://en.wikipedia.org/w/api.php?" + query,
        headers={"User-Agent": "LinkedGame/1.0 (https://github.com/SMOO1/linked)"})
    with urllib.request.urlopen(request, timeout=30) as response:
        pages = json.load(response)["query"]["pages"]
    bad += [p["title"] for p in pages if p.get("missing") or "disambiguation" in p.get("pageprops", {})]

if bad:
    sys.exit("Missing or disambiguation pages: " + ", ".join(bad))
print(f"All {len(titles)} topics are real articles.")
