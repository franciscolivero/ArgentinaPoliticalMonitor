#!/usr/bin/env python3
"""
fetch_polymarket.py — snapshot the Argentina presidential-winner market history.

Runs server-side (e.g. from a GitHub Action), so it is NOT subject to browser
CORS. It reads the Polymarket Gamma API to discover each candidate's CLOB token,
pulls the daily price history per candidate (Data API v2), and writes polymarket_history.json
at the repo root. The dashboard reads that file (same-origin, no CORS) to draw
the "implied probability over time" chart.

Usage:
    pip install requests
    python fetch_polymarket.py
"""

import json, datetime, sys, os
import requests

SLUG = "argentina-presidential-election-winner"
GAMMA = "https://gamma-api.polymarket.com/events"
# The CLOB's /prices-history was retired (HTTP 410 since 11 Dec 2026); history now
# lives on the Data API v2 route, keyed by token id, with points under "data".
HIST = "https://data-api.polymarket.com/v2/prices-history"
TOP_N = 4                       # candidates to track
OUT = "polymarket_history.json"
HEADERS = {"User-Agent": "arg2027-monitor/1.0 (+github-pages)"}


def get(url, params=None):
    r = requests.get(url, params=params, headers=HEADERS, timeout=40)
    r.raise_for_status()
    return r.json()


def _ts_to_day(v):
    """Accept epoch seconds, epoch milliseconds or an ISO string."""
    if isinstance(v, str) and not v.strip().lstrip("-").isdigit():
        return v.strip()[:10]
    v = int(float(v))
    if v > 10**11:              # milliseconds
        v //= 1000
    return datetime.datetime.fromtimestamp(v, datetime.timezone.utc).strftime("%Y-%m-%d")


def _points_from(payload):
    rows = payload.get("data") if isinstance(payload, dict) else payload
    if isinstance(payload, dict) and not rows:
        rows = payload.get("history") or []
    out = []
    for d in rows or []:
        try:
            t = d.get("timestamp", d.get("t", d.get("time")))
            p = float(d.get("price", d.get("p")))
            out.append((_ts_to_day(t), p))
        except Exception:
            continue
    return out


def fetch_history(token):
    """Daily history for one token from the Data API v2 (paged with a cursor)."""
    attempts = [
        {"token_id": token, "interval": "max", "bucket_seconds": 86400},
        {"token_id": token, "interval": "max"},
        {"tokenId": token, "interval": "max", "bucketSeconds": 86400},
    ]
    last_err = None
    for base in attempts:
        try:
            pts, params = [], dict(base)
            for _ in range(50):                      # page guard
                j = get(HIST, params)
                pts += _points_from(j)
                cur = isinstance(j, dict) and (j.get("next_cursor") or j.get("nextCursor")
                                               or j.get("cursor"))
                if not cur or cur in ("LTE=", params.get("cursor")):
                    break
                params["cursor"] = cur
            if pts:
                return pts
        except Exception as e:
            last_err = e
    if last_err:
        raise last_err
    return []


def clean_name(s):
    s = (s or "").strip()
    # "Will Javier Milei win the 2027 ..." -> "Javier Milei"
    if s.lower().startswith("will "):
        s = s[5:]
    for cut in (" win", " to win"):
        i = s.lower().find(cut)
        if i > 0:
            s = s[:i]
    return s.strip()


def main():
    ev = get(GAMMA, {"slug": SLUG})
    ev = ev[0] if isinstance(ev, list) else ev
    markets = ev.get("markets") or []

    cands = []
    for m in markets:
        try:
            price = float(json.loads(m["outcomePrices"])[0])
        except Exception:
            try:
                price = float(m.get("lastTradePrice"))
            except Exception:
                continue
        try:
            token = json.loads(m["clobTokenIds"])[0]
        except Exception:
            token = None
        if not token:
            continue
        cands.append({"name": clean_name(m.get("groupItemTitle") or m.get("question")),
                      "price": price, "token": token})

    cands.sort(key=lambda c: c["price"], reverse=True)
    cands = cands[:TOP_N]
    if not cands:
        print("No candidates found; leaving existing file untouched.", file=sys.stderr)
        sys.exit(1)

    out = {"updated": datetime.datetime.now(datetime.timezone.utc).strftime("%Y-%m-%dT%H:%M:%S.%fZ"),
           "slug": SLUG, "candidates": []}

    # Keep whatever history is already on disk: a failed or empty fetch must never
    # wipe the series (that is what turned the chart into the fallback bars).
    prev = {}
    if os.path.exists(OUT):
        try:
            for c in json.load(open(OUT, encoding="utf-8")).get("candidates", []):
                prev[c["name"]] = {d: v for d, v in c.get("points") or []}
        except Exception:
            pass
    today = datetime.datetime.now(datetime.timezone.utc).strftime("%Y-%m-%d")

    for c in cands:
        by_day = dict(prev.get(c["name"], {}))
        try:
            hist = fetch_history(c["token"])
        except Exception as e:
            print(f"  ! history failed for {c['name']}: {e}", file=sys.stderr)
            hist = []
        scale = 100 if hist and max(p for _, p in hist) <= 1.0 else 1
        for day, p in hist:                          # last value of each day wins
            by_day[day] = round(p * scale, 1)
        # always record today's live Gamma price, so the series grows even if the
        # history endpoint changes again
        by_day[today] = round(c["price"] * 100, 1)
        points = [[day, by_day[day]] for day in sorted(by_day)]
        out["candidates"].append({"name": c["name"], "points": points})
        print(f"  {c['name']}: {len(hist)} history rows, {len(points)} daily points "
              f"(latest {points[-1][1]}%)")

    with open(OUT, "w", encoding="utf-8") as f:
        json.dump(out, f, ensure_ascii=False, separators=(",", ":"))
    print(f"wrote {OUT} with {len(out['candidates'])} candidates")


if __name__ == "__main__":
    main()
