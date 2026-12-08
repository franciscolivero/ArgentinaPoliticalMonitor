#!/usr/bin/env python3
"""
fetch_encuestar_espacio.py — snapshot EncuestAR's NATIONAL VOTE-BY-SPACE series and write it
into espacio_history.json, which the dashboard reads for the "by space" and "LLA+PRO alliance"
charts.

Sibling of fetch_encuestar.py (ballotage) and fetch_encuestar_firstround.py. Those scrape the
head-to-head rows; this one reads the per-space race at
    https://encuestas-argentinas.com/carrera/voto-nacional-espacio/
where every poll is already normalised by the aggregator to seven canonical spaces plus the
"Alianza LLA+PRO" line (which is the day-by-day SUM of the LLA and PRO averages — a sum, not a
measured coalition). We consume that normalised series rather than re-deriving it from each
pollster's idiosyncratic categories.

The page renders every point as a tooltip string of the exact form
    <Consultora> — <Espacio>: <valor>% (fin de campo <YYYY-MM-DD>)
so we regex those out of the served HTML directly, which is robust to the surrounding markup
(the same string turns up whether it sits in an SVG <title>, an aria-label or a text node).
It also carries a headline block of current averages, which we keep as a cross-check snapshot.

For each space we build a per-poll series plus a Gaussian-smoothed poll-average (same kernel as
the other scrapers) and write espacio_history.json. Nothing is invented: if the fetch or parse
fails the file is left untouched; if too few points match it is left untouched and we exit 0
(a normal "nothing to update" day, not a workflow failure).

Usage:
    pip install requests beautifulsoup4 lxml numpy
    python fetch_encuestar_espacio.py                    # live scrape -> espacio_history.json
    python fetch_encuestar_espacio.py --list-espacios    # just print the spaces + point counts
    python fetch_encuestar_espacio.py --from-file p.txt   # parse a saved copy of the page
    python fetch_encuestar_espacio.py --out other.json    # write somewhere else (testing)
"""

import re, sys, json, html, datetime, pathlib
from collections import Counter, defaultdict

SRC_URL = "https://encuestas-argentinas.com/carrera/voto-nacional-espacio/"
OUT = "espacio_history.json"

# The seven canonical spaces the aggregator normalises to. "Alianza LLA+PRO" is its day-by-day
# sum of LLA and PRO (a sum, not a measurement). Order here is the display order we prefer.
SPACES = ["La Libertad Avanza", "Peronismo", "PRO", "Izquierda",
          "Sin definir", "Resto", "Alianza LLA+PRO"]
ALLIANCE = "Alianza LLA+PRO"

# One tooltip point: "<Consultora> — <Espacio>: <valor>% (fin de campo <YYYY-MM-DD>)".
# The character classes stop at '<'/'>' so a match never crosses an HTML tag boundary.
POINT_RE = re.compile(
    r"([^<>—–\n]+?)\s*[—–]\s*([^<>:—–\n]+?):\s*([\d]+(?:[.,]\d+)?)\s*%\s*"
    r"\(\s*fin de campo:?\s*(\d{4}-\d{2}-\d{2})[^)]*\)", re.I)

# Headline current-average block: "<Espacio><valor>%" (no separator on the page).
HEAD_RE = re.compile(
    r"(Alianza LLA\+PRO|La Libertad Avanza|Peronismo|Sin definir|Izquierda|Resto|PRO)\s*"
    r"([\d]+(?:[.,]\d+)?)\s*%")

BW_DAYS   = 16    # Gaussian kernel bandwidth for the smoothed average (matches sibling scrapers)
STEP_DAYS = 7     # one average point per week


def fetch_html():
    import requests
    r = requests.get(SRC_URL, headers={"User-Agent": "arg2027-monitor/1.0 (+github-pages)"},
                     timeout=40)
    r.raise_for_status()
    r.encoding = r.apparent_encoding or r.encoding
    return r.text


def _num(s):
    s = s.strip()
    return float(s.replace(".", "").replace(",", ".")) if ("," in s) else float(s)


def _variants(text):
    """The raw page, entity-decoded, and a tag-stripped copy: a tooltip may sit in an attribute,
    an SVG <title> or be split across inline tags, so we read all three and de-duplicate."""
    import html as _html
    dec = _html.unescape(text).replace("\xa0", " ")
    stripped = re.sub(r"\s+", " ", re.sub(r"<[^>]+>", " ", dec))
    return [dec, stripped]


def parse_points(text, known_firms=()):
    """Return {space: [(date, firm, value), ...]} from every tooltip string in the page."""
    import html as _html     # firm names can arrive double-escaped ("D&amp;#39;Alessio")
    series = defaultdict(list)
    raw, stripped = _variants(text)
    raw_hits = POINT_RE.findall(raw)
    known = sorted({re.sub(r"\s+", " ", f).strip(" ·-–—") for f, *_ in raw_hits} |
                   set(known_firms), key=len, reverse=True)
    hits = list(raw_hits)
    for firm, space, val, date in POINT_RE.findall(stripped):
        # without tags around it the firm capture can swallow preceding text: snap it to a
        # firm we already know, or accept it only if it is short enough to be a name
        f = re.sub(r"\s+", " ", firm).strip(" ·-–—")
        f = next((k for k in known if f.endswith(k)), f if len(f) <= 60 else None)
        if f:
            hits.append((f, space, val, date))
    for firm, space, val, date in hits:
        space = re.sub(r"\s+", " ", space).strip()
        firm  = re.sub(r"\s+", " ", _html.unescape(_html.unescape(firm))).strip(" ·-–—")
        if space not in SPACES:
            continue
        try:
            datetime.date.fromisoformat(date)
            v = _num(val)
        except (ValueError, TypeError):
            continue
        series[space].append((date, firm, v))
    return series


def parse_headline(text):
    """Return {space: value} from the current-average block, best-effort."""
    out = {}
    for space, val in HEAD_RE.findall(_variants(text)[1]):
        out.setdefault(space.strip(), _num(val))   # first hit wins (the summary block)
    return out


def smoothed_average(points, start=None, end=None):
    """points: list of (date, firm, value). Returns {dates, values} on a weekly grid from start to
    end (default: the first and last poll), so every space can share one grid."""
    import numpy as np
    pts = sorted(points, key=lambda p: p[0])
    if len(pts) < 2:
        return {"dates": [], "values": []}
    d0 = datetime.date.fromisoformat(start or pts[0][0])
    d1 = datetime.date.fromisoformat(end or pts[-1][0])
    xs = np.array([(datetime.date.fromisoformat(p[0]) - d0).days for p in pts], float)
    ys = np.array([p[2] for p in pts], float)
    grid, d = [], d0
    while d <= d1:
        grid.append(d); d += datetime.timedelta(days=STEP_DAYS)
    if grid[-1] != d1:
        grid.append(d1)
    dates, vals = [], []
    for g in grid:
        w = np.exp(-0.5 * ((xs - (g - d0).days) / BW_DAYS) ** 2)
        s = w.sum()
        if s <= 0:
            continue
        dates.append(g.isoformat())
        vals.append(round(float((w * ys).sum() / s), 1))
    return {"dates": dates, "values": vals}


def build(series, headline):
    """Assemble the espacio_history.json payload from parsed per-space points.

    Every space is averaged on one shared weekly grid. The alliance line is the day-by-day SUM of
    the LLA and PRO averages, as the dashboard says: averaging the aggregator's per-poll alliance
    figures instead would use a different set of polls (only those that report PRO separately)
    and no longer equal LLA + PRO."""
    uniqs = {}
    for space in SPACES:
        pts = series.get(space, [])
        if not pts:
            continue
        # de-dupe on (firm, date), keep first
        seen, uniq = set(), []
        for date, firm, v in pts:
            key = (firm.lower(), date)
            if key in seen:
                continue
            seen.add(key); uniq.append((date, firm, v))
        uniq.sort(key=lambda p: p[0])
        uniqs[space] = uniq
    if not uniqs:
        return None
    start = min(u[0][0] for u in uniqs.values())
    end = max(u[-1][0] for u in uniqs.values())
    spaces_out = {space: {"polls": [{"date": d, "firm": f, "value": v} for d, f, v in uniq],
                          "avg": smoothed_average(uniq, start, end)}
                  for space, uniq in uniqs.items()}
    lla, pro = spaces_out.get("La Libertad Avanza"), spaces_out.get("PRO")
    if lla and pro and lla["avg"]["dates"] == pro["avg"]["dates"]:
        alliance = spaces_out.setdefault(ALLIANCE, {"polls": []})
        alliance["avg"] = {"dates": lla["avg"]["dates"],
                           "values": [round(a + b, 1) for a, b in
                                      zip(lla["avg"]["values"], pro["avg"]["values"])]}
    return {
        "updated": datetime.datetime.now(datetime.timezone.utc).isoformat().replace("+00:00", "Z"),
        "source": SRC_URL,
        "race": "Intención de voto nacional por espacio",
        "attribution": "EncuestAR — promedio de encuestas de terceros, con atribución",
        "order": [s for s in SPACES if s in spaces_out],
        "headline": headline,
        "spaces": spaces_out,
    }


def get_text(args):
    if "--from-file" in args:
        return pathlib.Path(args[args.index("--from-file") + 1]).read_text(encoding="utf-8")
    return fetch_html()


def main():
    args = sys.argv[1:]
    out_path = args[args.index("--out") + 1] if "--out" in args else OUT

    try:
        text = get_text(args)
    except Exception as e:
        print(f"  ! fetch/parse failed ({e}); leaving {out_path} untouched.", file=sys.stderr)
        sys.exit(1)

    known = set()
    try:
        prev0 = json.loads(pathlib.Path(out_path).read_text(encoding="utf-8"))
        known = {p["firm"] for b in prev0.get("spaces", {}).values() for p in b.get("polls", [])}
    except (OSError, ValueError, KeyError):
        pass
    series = parse_points(text, known)
    headline = parse_headline(text)

    if "--list-espacios" in args:
        print("Spaces parsed (points):")
        for s in SPACES:
            print(f"  {len(series.get(s, [])):>3}  {s}")
        tot = sum(len(v) for v in series.values())
        print(f"\nTotal points: {tot}. Headline: "
              + ", ".join(f"{k} {v}" for k, v in headline.items()))
        return

    total = sum(len(v) for v in series.values())
    if total < 3:
        print(f"  · only {total} point(s) parsed; nothing to update, leaving {out_path} "
              f"untouched. Run --list-espacios to inspect.", file=sys.stderr)
        return

    # Merge with what we already hold so a poll never drops out because one day's markup
    # changed: today's scrape wins for any (firm, date) it sees, older rows are kept otherwise.
    try:
        prev = json.loads(pathlib.Path(out_path).read_text(encoding="utf-8"))
        for space, blk in (prev.get("spaces") or {}).items():
            seen = {(f.lower(), d) for d, f, _ in series.get(space, [])}
            for p in blk.get("polls", []):
                firm = html.unescape(html.unescape(p["firm"]))
                if (firm.lower(), p["date"]) not in seen:
                    seen.add((firm.lower(), p["date"]))
                    series[space].append((p["date"], firm, p["value"]))
    except (OSError, ValueError, KeyError):
        pass

    data = build(series, headline)
    pathlib.Path(out_path).write_text(
        json.dumps(data, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")

    def tip(space):
        a = data["spaces"].get(space, {}).get("avg", {})
        return f"{a['values'][-1]}%" if a.get("values") else "n/a"
    print(f"wrote {out_path}: {len(data['spaces'])} spaces, {total} points. "
          f"Latest smoothed — LLA {tip('La Libertad Avanza')}, "
          f"Peronismo {tip('Peronismo')}, Alianza {tip(ALLIANCE)}")


if __name__ == "__main__":
    main()
