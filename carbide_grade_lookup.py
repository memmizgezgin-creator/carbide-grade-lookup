#!/usr/bin/env python3
"""carbide-grade-lookup: cross-brand carbide insert grade lookup.

Uses the free, keyless CuttingToolsAI JSON API (https://cuttingtoolsai.eu/api).
Standard library only. Python 3.8+.

Usage:
  carbide_grade_lookup.py GC4325
  carbide_grade_lookup.py GC4325 --target Kennametal
  carbide_grade_lookup.py GC4325 --verified-only --json
"""
import argparse
import json
import sys
import urllib.error
import urllib.parse
import urllib.request

API = "https://cuttingtoolsai.eu/api/xref"


def lookup(grade, brand=None, timeout=20):
    params = {"grade": grade}
    if brand:
        params["brand"] = brand
    url = API + "?" + urllib.parse.urlencode(params)
    req = urllib.request.Request(url, headers={"User-Agent": "carbide-grade-lookup/1.0"})
    with urllib.request.urlopen(req, timeout=timeout) as resp:
        return json.load(resp)


def main(argv=None):
    p = argparse.ArgumentParser(description="Find other-brand carbide grades at the same ISO application position.")
    p.add_argument("grade", help="grade to look up, e.g. GC4325")
    p.add_argument("--brand", help="brand of the grade you have (disambiguates)")
    p.add_argument("--target", help="only show this target brand, e.g. Kennametal")
    p.add_argument("--verified-only", action="store_true", help="only rows marked verified")
    p.add_argument("--json", action="store_true", help="print raw JSON of the filtered results")
    args = p.parse_args(argv)

    try:
        data = lookup(args.grade, args.brand)
    except urllib.error.URLError as e:
        print("request failed: %s" % e, file=sys.stderr)
        return 2

    rows = data.get("results", [])
    if args.target:
        rows = [r for r in rows if r["brand"].lower() == args.target.lower()]
    if args.verified_only:
        rows = [r for r in rows if r.get("verified")]

    if args.json:
        print(json.dumps(rows, indent=2))
        return 0 if rows else 1

    matched = data.get("matched", [])
    if not matched:
        print("No match for %r." % args.grade)
        return 1
    for m in matched:
        print("%s %s  (ISO %s)" % (m["brand"], m["grade"], m["iso_app_class"]))
    print("-" * 48)
    for r in rows:
        flag = "verified" if r.get("verified") else "unverified"
        print("%-22s %-12s %-5s %s" % (r["brand"], r["grade"], r["iso_app_class"], flag))
    print("%d rows. Same ISO position is a starting point, not a proven equivalent." % len(rows))
    return 0 if rows else 1


if __name__ == "__main__":
    sys.exit(main())
