#!/usr/bin/env python3
import os, sys, requests, json
from datetime import datetime, timezone

POSTHOG_HOST = os.environ.get("POSTHOG_HOST", "https://us.posthog.com")
PROJECT_ID = os.environ.get("POSTHOG_PROJECT_ID", "176241")
API_KEY = os.environ.get("POSTHOG_API_KEY", "")

HEADERS = {
    "Authorization": f"Bearer {API_KEY}",
    "Content-Type": "application/json",
}

def run_query(hogql: str):
    url = f"{POSTHOG_HOST}/api/projects/{PROJECT_ID}/query/"
    payloads = [
        {"query": hogql},
        {"query": {"kind": "HogQLQuery", "query": hogql}},
    ]
    for p in payloads:
        r = requests.post(url, headers=HEADERS, json=p, timeout=60)
        if r.status_code == 200:
            return r.json()
    r.raise_for_status()

def parse_results(res):
    cols = [c["name"] if isinstance(c, dict) and "name" in c else c for c in res.get("columns", [])]
    rows = res.get("results", [])
    out = []
    for row in rows:
        out.append(dict(zip(cols, row)))
    return out

TOTALS_Q = """
SELECT
    count() AS pageviews,
    count(DISTINCT distinct_id) AS unique_visitors
FROM events
WHERE event = '$pageview'
  AND timestamp >= now() - INTERVAL 7 DAY
  AND (properties.$host = 'ampcode.com' OR properties.$current_url LIKE '%ampcode.com%')
"""

UTMS_Q = """
SELECT
    nullIf(properties.utm_source, '') AS utm_source,
    nullIf(properties.utm_medium, '') AS utm_medium,
    count() AS pageviews,
    count(DISTINCT distinct_id) AS unique_visitors
FROM events
WHERE event = '$pageview'
  AND timestamp >= now() - INTERVAL 7 DAY
  AND (properties.$host = 'ampcode.com' OR properties.$current_url LIKE '%ampcode.com%')
GROUP BY utm_source, utm_medium
ORDER BY pageviews DESC
LIMIT 10
"""

REF_Q = """
SELECT
    coalesce(nullIf(properties.$referring_domain, ''), 'direct/none') AS ref_domain,
    count() AS pageviews,
    count(DISTINCT distinct_id) AS unique_visitors
FROM events
WHERE event = '$pageview'
  AND timestamp >= now() - INTERVAL 7 DAY
  AND (properties.$host = 'ampcode.com' OR properties.$current_url LIKE '%ampcode.com%')
GROUP BY ref_domain
ORDER BY pageviews DESC
LIMIT 10
"""

def main():
    if not API_KEY:
        print("Error: POSTHOG_API_KEY not set", file=sys.stderr)
        sys.exit(1)
        
    totals = parse_results(run_query(TOTALS_Q))[0]
    utms = parse_results(run_query(UTMS_Q))
    refs = parse_results(run_query(REF_Q))

    total_pv = totals["pageviews"]
    total_uv = totals["unique_visitors"]

    print(f"ampcode.com traffic (last 7 days)")
    print(f"Pageviews: {total_pv}")
    print(f"Unique visitors: {total_uv}")
    print()
    
    print("Top traffic sources:")
    if utms and any(r.get("utm_source") or r.get("utm_medium") for r in utms):
        for r in utms[:5]:
            src = r.get("utm_source") or "none"
            med = r.get("utm_medium") or "none"
            print(f"  {src} / {med}: {r['pageviews']} pageviews, {r['unique_visitors']} visitors")
    else:
        print("  No UTM-tagged traffic")
    
    print()
    print("Top referring domains:")
    if refs:
        for r in refs[:5]:
            print(f"  {r['ref_domain']}: {r['pageviews']} pageviews, {r['unique_visitors']} visitors")

if __name__ == "__main__":
    try:
        main()
    except Exception as e:
        print(f"Error: {e}", file=sys.stderr)
        sys.exit(1)
