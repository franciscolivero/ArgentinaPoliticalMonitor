#!/usr/bin/env python3
"""
post_data.py — one place that turns the monitor's data files into (a) chart tables for
Datawrapper and (b) the numbers the Substack drafts quote. Used by publish_datawrapper.py and
draft_posts.py. Reads only files already in the repo.
"""

import csv, io, json, datetime, pathlib

HERE = pathlib.Path(__file__).parent
MONTHS_ES = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"]
MONTHS_ES_LONG = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto",
                  "septiembre", "octubre", "noviembre", "diciembre"]


def load(name):
    p = HERE / name
    return json.loads(p.read_text(encoding="utf-8")) if p.exists() else None


def table(header, rows):
    buf = io.StringIO()
    w = csv.writer(buf, lineterminator="\n")
    w.writerow(header)
    for r in rows:
        w.writerow(["" if v is None else v for v in r])
    return buf.getvalue()


def at(dates, vals, target):
    """Last value on or before `target` (ISO date)."""
    best = None
    for d, v in zip(dates, vals):
        if d <= target and v is not None:
            best = v
    return best


def ago(days, ref=None):
    ref = ref or datetime.date.today()
    return (ref - datetime.timedelta(days=days)).isoformat()


def fdate(iso):
    d = datetime.date.fromisoformat(iso[:10])
    return f"{d.day} de {MONTHS_ES_LONG[d.month - 1]}"


def fmonth(iso):
    d = datetime.date.fromisoformat(iso[:10])
    return f"{MONTHS_ES_LONG[d.month - 1]} de {d.year}"


def pct(v, nd=0):
    return ("—" if v is None else f"{v:.{nd}f}".replace(".", ",")) + ("%" if v is not None else "")


def num(v, nd=2):
    return "—" if v is None else f"{v:.{nd}f}".replace(".", ",").replace("-", "−")


def delta(new, old, nd=1, unit=" pp"):
    if new is None or old is None:
        return "sin comparación"
    d = new - old
    if abs(d) < 0.5 * 10 ** -nd:
        return "sin cambios"
    return f"{'+' if d > 0 else '−'}{abs(d):.{nd}f}".replace(".", ",") + unit


# ---------------------------------------------------------------------------- Argentina tables
def _interp(dates, vals, d):
    """Linear interpolation of an average onto date d (None outside its range)."""
    import bisect
    if not dates or d < dates[0] or d > dates[-1]:
        return None
    i = bisect.bisect_left(dates, d)
    if dates[i] == d:
        return vals[i]
    d0, d1 = datetime.date.fromisoformat(dates[i - 1]), datetime.date.fromisoformat(dates[i])
    t = (datetime.date.fromisoformat(d) - d0).days / max(1, (d1 - d0).days)
    return round(vals[i - 1] + t * (vals[i] - vals[i - 1]), 2)


def with_dots(avgs, dots, start=None):
    """avgs: [(label, dates, values)] smooth lines; dots: [(label, [(date, value)])] individual polls.
    Returns a table on the union of dates: lines interpolated (so they stay continuous), dots only on
    the dates a poll exists (Datawrapper draws them as symbols with an invisible line)."""
    dd = [dict((d, v) for d, v in pts if v is not None) for _, pts in dots]
    dates = sorted({d for _, ds, _ in avgs for d in ds} | {d for m in dd for d in m})
    if start:
        dates = [d for d in dates if d >= start]
    rows = []
    for d in dates:
        row = [d] + [_interp(ds, vs, d) for _, ds, vs in avgs] + [m.get(d) for m in dd]
        rows.append(row)
    return table(["Fecha"] + [a[0] for a in avgs] + [x[0] for x in dots], rows)


def dot_label(name):
    return f"{name} · encuestas"


def _firm_key(name):
    import re, unicodedata
    s = "".join(c for c in unicodedata.normalize("NFD", name or "") if not unicodedata.combining(c)).lower()
    s = re.sub(r"\b(consultora|consultores|consulting|asociados|grupo)\b", "", s)
    return (re.sub(r"[^a-z0-9 ]", " ", s).split() or [""])[0]


def runoff_polls():
    """Milei-Kicillof polls as index.html (chart 01) uses them: EncuestAR's table plus the press polls in
    runoff_matchups.csv that it does not list. EncuestAR can go weeks without adding polls."""
    day = datetime.date.fromisoformat
    enc = (load("encuestas_history.json") or {}).get("polls", [])
    press, path = [], HERE / "runoff_matchups.csv"
    rows = []
    if path.exists():
        with open(path, encoding="utf-8") as f:
            rows = sorted((r for r in csv.DictReader(f) if r["opponent"] == "Kicillof" and r["milei"] and r["opponent_share"]),
                          key=lambda r: r["end_date"])
    for r in rows:
        d, k, m, o = day(r["end_date"]), _firm_key(r["firm"]), float(r["milei"]), float(r["opponent_share"])
        if any(_firm_key(p["firm"]) == k and abs((day(p["date"]) - d).days) <= 10 for p in enc):
            continue
        if any(abs((day(p["date"]) - d).days) <= 7 and ((p["milei"], p["kicillof"]) == (m, o) or _firm_key(p["firm"]) == k)
               for p in press):
            continue
        press.append({"date": r["end_date"], "firm": r["firm"], "milei": m, "kicillof": o})
    return sorted([p for p in enc if not p.get("archived")] + press, key=lambda p: p["date"])


def runoff():
    """Table and average of the runoff: Gaussian kernel, 16 days, one point a week, as in index.html."""
    import math
    polls = runoff_polls()
    xs = [datetime.date.fromisoformat(p["date"]).toordinal() for p in polls]
    a = {"dates": [], "milei": [], "kicillof": []}
    for g in (sorted({*range(xs[0], xs[-1] + 1, 7), xs[-1]}) if xs else []):
        w = [math.exp(-0.5 * ((x - g) / 16) ** 2) for x in xs]
        a["dates"].append(datetime.date.fromordinal(g).isoformat())
        for k in ("milei", "kicillof"):
            a[k].append(round(sum(wi * p[k] for wi, p in zip(w, polls)) / sum(w), 1))
    t = with_dots([("Milei", a["dates"], a["milei"]), ("Kicillof", a["dates"], a["kicillof"])],
                  [(dot_label("Milei"), [(p["date"], p["milei"]) for p in polls]),
                   (dot_label("Kicillof"), [(p["date"], p["kicillof"]) for p in polls])])
    return t, a


ESPACIO_LABELS = {"La Libertad Avanza": "LLA", "Peronismo": "Peronismo", "PRO": "PRO",
                  "Izquierda": "Izquierda", "Sin definir": "Indecisos", "Alianza LLA+PRO": "LLA + PRO"}


def espacio(spaces):
    s = load("espacio_history.json") or {"spaces": {}}
    avgs, dots = [], []
    for sp in spaces:
        blk = s["spaces"].get(sp, {})
        av = blk.get("avg", {})
        avgs.append((ESPACIO_LABELS[sp], av.get("dates", []), av.get("values", [])))
        dots.append((dot_label(ESPACIO_LABELS[sp]), [(p["date"], p["value"]) for p in blk.get("polls", [])]))
    return with_dots(avgs, dots), s


def approval(months=12):
    a = load("approval_history.json") or {"avg": {"dates": []}}
    av = a["avg"]
    start = ago(months * 31)
    polls = a.get("polls", [])
    t = with_dots([("Aprueba", av["dates"], av["approve"]), ("Desaprueba", av["dates"], av["disapprove"])],
                  [(dot_label("Aprueba"), [(p["date"], p.get("approve")) for p in polls]),
                   (dot_label("Desaprueba"), [(p["date"], p.get("disapprove")) for p in polls])], start=start)
    return t, a


COMP_ES = {"General evaluation of government": "Evaluación general",
           "Capacity to solve problems": "Capacidad para resolver problemas",
           "Honesty of officials": "Honestidad",
           "Efficiency of public spending": "Eficiencia del gasto",
           "Concern for the general interest": "Preocupación por el interés general"}


def icg():
    d = load("data.json")["icg"]
    t1 = table(["Mes", "ICG"], [(p["date"], p["value"]) for p in d["index"]])
    c = d["components"]
    keys = list(c["series"])
    t2 = table(["Mes"] + [COMP_ES.get(k, k) for k in keys],
               [[m] + [c["series"][k][i] for k in keys] for i, m in enumerate(c["months"])])
    return t1, t2, d


PRES_ES = {"Nestor Kirchner": "N. Kirchner", "Cristina Fernandez de Kirchner I": "CFK I",
           "Cristina Fernandez de Kirchner II": "CFK II", "Mauricio Macri": "Macri",
           "Alberto Fernandez": "A. Fernández", "Javier Milei": "Milei"}


def icg_by_president():
    import openpyxl
    ws = openpyxl.load_workbook(HERE / "Evolution_ICG.xlsx", data_only=True).worksheets[0]
    series, cur = {}, None
    for r in ws.iter_rows(min_row=2, values_only=True):
        if r[0]:
            cur = str(r[0]).strip()
            series[cur] = {}
        if cur and r[1] is not None and r[2] not in (None, ""):
            series[cur][int(r[1])] = round(float(r[2]), 2)
    milei = next(k for k in series if "Milei" in k)
    maxm = max(series[milei])
    names = list(series)
    rows = [[m] + [series[p].get(m) for p in names] for m in range(0, maxm + 1)]
    return table(["Mes de gestión"] + [PRES_ES.get(p, p) for p in names], rows), series, maxm


ELECTIONS = [  # year, kind, ICG in the election month, incumbent's vote (see index.html)
    (2005, "Legislativa", 2.192, 39.46), (2007, "Presidencial", 1.678, 45.29),
    (2009, "Legislativa", 1.340, 29.89), (2011, "Presidencial", 2.621, 54.11),
    (2013, "Legislativa", 1.976, 33.05), (2015, "Presidencial", 1.909, 37.08),
    (2017, "Legislativa", 2.828, 41.75), (2019, "Presidencial", 2.009, 40.28),
    (2021, "Legislativa", 1.454, 34.17), (2023, "Presidencial", 1.223, 36.78),
    (2025, "Legislativa", 2.101, 40.66)]


def icg_votes(latest_icg):
    xs = [e[2] * 20 for e in ELECTIONS]
    ys = [e[3] for e in ELECTIONS]
    n = len(xs)
    mx, my = sum(xs) / n, sum(ys) / n
    sxy = sum((x - mx) * (y - my) for x, y in zip(xs, ys))
    sxx = sum((x - mx) ** 2 for x in xs)
    syy = sum((y - my) ** 2 for y in ys)
    b = sxy / sxx
    a = my - b * mx
    r = sxy / (sxx * syy) ** 0.5
    rows = [(e[0], e[1], round(e[2] * 20, 1), e[3]) for e in ELECTIONS]
    lx = round(latest_icg * 20, 1)
    return table(["Año", "Tipo", "Voto implícito (ICG×20)", "Voto del oficialismo"], rows), \
        {"a": a, "b": b, "r": r, "implied": lx, "fitted": a + b * lx}


def polymarket(top=4):
    pm = load("polymarket_history.json") or {"candidates": []}
    cands = [c for c in pm["candidates"] if len(c.get("points", [])) > 1][:top]
    dates = sorted({p[0] for c in cands for p in c["points"]})
    cols = [dict((p[0], p[1]) for p in c["points"]) for c in cands]
    rows = [[d] + [c.get(d) for c in cols] for d in dates]
    return table(["Fecha"] + [c["name"] for c in cands], rows), cands


def governors():
    import openpyxl
    ws = openpyxl.load_workbook(HERE / "Governors_CB.xlsx", data_only=True).worksheets[0]
    rows, month = [], None
    for r in ws.iter_rows(min_row=2, values_only=True):
        if r[1] is None or r[3] is None:
            continue
        rows.append({"rank": r[0], "gov": r[1], "prov": r[2], "pos": float(r[3]), "neg": float(r[4]),
                     "ns": float(r[5]), "prev": (float(r[6]) if r[6] not in (None, "") else None)})
        month = r[7] or month
    rows.sort(key=lambda x: -x["pos"])
    t = table(["Gobernador", "Positiva", "Negativa", "NS/NC"],
              [(f"{x['gov']} ({x['prov']})", x["pos"], x["neg"], x["ns"]) for x in rows])
    return t, rows, month



# ------------------------------------------------------------- national leaders, province by province
PROV_SHORT = {"Buenos Aires": "Prov. de Buenos Aires", "Santiago del Estero": "Sgo. del Estero"}


def provincial_image():
    """CB's positive image of Milei, Kicillof and Bullrich in each province (provincial_image_CB.csv).
    Returns (data, months): data[(month, leader, province)] = (positive, negative), months sorted."""
    path = HERE / "provincial_image_CB.csv"
    if not path.exists():
        return {}, []
    data = {}
    with open(path, encoding="utf-8") as f:
        for r in csv.DictReader(f):
            data[(r["month"], r["leader"], r["province"])] = (float(r["positive"]), float(r["negative"]))
    return data, sorted({k[0] for k in data})


def _mlabel(m):
    return f"{MONTHS_ES[int(m[5:7]) - 1]}. {m[:4]}"


def prov_shift():
    """Dot plot: Milei's positive image in each province, first vs. latest measurement, sorted by the change."""
    data, months = provincial_image()
    if len(months) < 2:
        return None, None
    a, b = months[0], months[-1]
    provs = sorted({k[2] for k in data if k[0] == b and k[1] == "Milei"},
                   key=lambda p: data[(b, "Milei", p)][0] - data[(a, "Milei", p)][0])
    cols = [f"Milei, {_mlabel(a)}", f"Milei, {_mlabel(b)}"]
    t = table(["Provincia"] + cols,
              [(PROV_SHORT.get(p, p), data[(a, "Milei", p)][0], data[(b, "Milei", p)][0]) for p in provs])
    return t, {"first": a, "last": b, "cols": cols}


def prov_latest():
    """Dot plot: latest positive image of Milei, Kicillof and Bullrich in each province, sorted by Milei."""
    data, months = provincial_image()
    if not months:
        return None, None
    m = months[-1]
    leaders = [l for l in ("Milei", "Kicillof", "Bullrich") if any(k[0] == m and k[1] == l for k in data)]
    provs = sorted({k[2] for k in data if k[0] == m}, key=lambda p: -data.get((m, "Milei", p), (0,))[0])
    t = table(["Provincia"] + leaders,
              [[PROV_SHORT.get(p, p)] + [data.get((m, l, p), (None,))[0] for l in leaders] for p in provs])
    return t, {"month": m, "leaders": leaders}


def prov_evolution():
    """Lines: average positive image across the 24 districts at each measurement, and in how many districts
    Milei is ahead of Kicillof. Simple (unweighted) average: each province counts once."""
    data, months = provincial_image()
    if not months:
        return None, None
    rows, summ = [], []
    for m in months:
        row = [f"{m}-15"]
        s = {"month": m}
        for l in ("Milei", "Kicillof", "Bullrich"):
            vals = [v[0] for k, v in data.items() if k[0] == m and k[1] == l]
            avg = round(sum(vals) / len(vals), 1) if vals else None
            row.append(avg)
            s[l] = avg
        provs = {k[2] for k in data if k[0] == m and k[1] == "Milei"}
        s["milei_ahead"] = sum(data[(m, "Milei", p)][0] > data.get((m, "Kicillof", p), (999,))[0] for p in provs)
        s["n"] = len(provs)
        rows.append(row)
        summ.append(s)
    return table(["Fecha", "Milei", "Kicillof", "Bullrich"], rows), {"months": months, "summary": summ, "data": data}


# ------------------------------------------------------------------------------ Latin America
MIN_POLLS = 2
COUNTRY_ES = {"Chile": "Chile", "Bolivia": "Bolivia", "Peru": "Perú", "Colombia": "Colombia",
              "Venezuela": "Venezuela", "Mexico": "México", "Ecuador": "Ecuador",
              "El Salvador": "El Salvador", "Panama": "Panamá", "Guatemala": "Guatemala",
              "Honduras": "Honduras", "Brazil": "Brasil", "Uruguay": "Uruguay", "Paraguay": "Paraguay",
              "Costa Rica": "Costa Rica", "Dominican Republic": "República Dominicana"}


def latam():
    L = load("latam_approval.json") or {"countries": {}}
    out = []
    for code, k in L["countries"].items():
        polls = k.get("polls", [])
        av = (k.get("avg") or {}).get("approve") or {}
        dv = (k.get("avg") or {}).get("disapprove") or {}
        if len(polls) < MIN_POLLS or not av.get("values"):
            continue
        last_poll = max(polls, key=lambda p: p["date"])
        out.append({"code": code, "country": COUNTRY_ES.get(k["country"], k["country"]),
                    "president": k["president"], "approve": av["values"][-1],
                    "disapprove": dv["values"][-1] if dv.get("values") else None,
                    "approve_30": at(av["dates"], av["values"], ago(30)),
                    "n": len(polls), "n_30": sum(1 for p in polls if p["date"] >= ago(30)),
                    "last": last_poll, "avg": av, "davg": dv, "polls": polls})
    ar = load("approval_history.json")
    if ar and ar.get("latest"):
        A = ar["avg"]
        out.append({"code": "AR", "country": "Argentina", "president": "Javier Milei",
                    "approve": ar["latest"]["approve"], "disapprove": ar["latest"]["disapprove"],
                    "approve_30": at(A["dates"], A["approve"], ago(30)), "n": len(ar.get("polls", [])),
                    "n_30": sum(1 for p in ar.get("polls", []) if p["date"] >= ago(30)),
                    "last": max(ar["polls"], key=lambda p: p["date"]), "avg": None, "davg": None})
    out.sort(key=lambda r: -r["approve"])
    return out


def latam_ranking_table(rows):
    return table(["Presidente", "Aprobación"],
                 [(f"{r['president']} ({r['country']})", round(r["approve"], 1)) for r in rows])


def latam_country_table(r):
    av, dv = r["avg"], r["davg"] or {}
    polls = r.get("polls", [])
    return with_dots([("Aprueba", av.get("dates", []), av.get("values", [])),
                      ("Desaprueba", dv.get("dates", []), dv.get("values", []))],
                     [(dot_label("Aprueba"), [(p["date"], p.get("approve")) for p in polls]),
                      (dot_label("Desaprueba"), [(p["date"], p.get("disapprove")) for p in polls])])


# ------------------------------------------------------------------------------------- Europe
EUROPE_ES = {"United Kingdom": "Reino Unido", "France": "Francia", "Germany": "Alemania", "Italy": "Italia",
             "Spain": "España", "Poland": "Polonia", "Netherlands": "Países Bajos", "Portugal": "Portugal",
             "Hungary": "Hungría", "Czechia": "Chequia", "Denmark": "Dinamarca", "Belgium": "Bélgica",
             "Austria": "Austria", "Ireland": "Irlanda", "Greece": "Grecia", "Norway": "Noruega",
             "Sweden": "Suecia", "Finland": "Finlandia", "Iceland": "Islandia", "Switzerland": "Suiza",
             "Slovakia": "Eslovaquia", "Slovenia": "Eslovenia", "Croatia": "Croacia", "Ukraine": "Ucrania",
             "Serbia": "Serbia"}
OFFICE_ES = {"Prime minister": "primer ministro", "President": "presidente", "Chancellor": "canciller",
             "Taoiseach": "taoiseach", "Prime minister (caretaker)": "primer ministro en funciones",
             "President of the Confederation": "presidente de la Confederación"}
FEMALE = {"Giorgia Meloni", "Mette Frederiksen", "Kristrún Frostadóttir"}


def europe():
    """Rows for every European leader with at least MIN_POLLS polls, highest approval first.
    Same shape as latam(), with 'president' holding the leader's name so the chart tables are shared."""
    E = load("europe_approval.json") or {"countries": {}}
    out = []
    for code, k in E["countries"].items():
        polls = k.get("polls", [])
        if not any(p.get("approve") is not None for p in polls):
            continue
        av = (k.get("avg") or {}).get("approve") or {}
        dv = (k.get("avg") or {}).get("disapprove") or {}
        if len(polls) < MIN_POLLS or not av.get("values"):
            continue
        office = OFFICE_ES.get(k.get("office", ""), (k.get("office") or "").lower())
        if k["leader"] in FEMALE and office == "primer ministro":
            office = "primera ministra"
        out.append({"code": code, "country": EUROPE_ES.get(k["country"], k["country"]),
                    "president": k["leader"], "office": office, "approve": av["values"][-1],
                    "disapprove": dv["values"][-1] if dv.get("values") else None,
                    "approve_30": at(av["dates"], av["values"], ago(30)),
                    "n": len(polls), "n_30": sum(1 for p in polls if p["date"] >= ago(30)),
                    "last": max((p for p in polls if p.get("approve") is not None), key=lambda p: p["date"]),
                    "avg": av, "davg": dv, "polls": polls})
    out.sort(key=lambda r: -r["approve"])
    return out


def europe_ranking_table(rows):
    return table(["Jefe de gobierno", "Aprobación"],
                 [(f"{r['president']} ({r['country']})", round(r["approve"], 1)) for r in rows])


# ------------------------------------------------------------------------------- forecasts
def forecast_ar():
    """Both Argentina models on one table: Simulation (forecast_sim.json), Blend (forecast_ar.json)
    and Polymarket. Returns (table, {"sim": ..., "blend": ...})."""
    S, B = load("forecast_sim.json"), load("forecast_ar.json")
    if not S and not B:
        return None, None
    def pc(v):
        return None if v is None else round(100 * v, 1)
    sim = dict(zip(S["series"]["date"], S["series"]["p"])) if S else {}
    bl = dict(zip(B["series"]["date"], B["series"]["p"])) if B else {}
    mk = dict(zip(B["series"]["date"], B["series"]["p_market"])) if B else {}
    dates = sorted(set(sim) | set(bl))
    rows = [(d, pc(sim.get(d)), pc(bl.get(d)), pc(mk.get(d))) for d in dates]
    return table(["Fecha", "Modelo de simulación", "Modelo combinado", "Polymarket"], rows), {"sim": S, "blend": B}


def forecast_latam():
    F = load("forecast_latam.json")
    if not F:
        return None, None
    rows = [(f"{r['president']} ({COUNTRY_ES.get(r['country'], r['country'])}, {r['next_election'][:4]})",
             round(100 * r["p"], 1)) for r in F["forecasts"]]
    return table(["Presidente (país, elección)", "Chance de que gane el oficialismo"], rows), F


# ------------------------------------------------------------------ economy (economy.json, INDEC and Di Tella)
SECTOR_ES = {"A": "agro", "B": "pesca", "C": "minas y canteras", "D": "industria", "E": "electricidad, gas y agua",
             "F": "construcción", "G": "comercio", "H": "hoteles y restaurantes", "I": "transporte y comunicaciones",
             "J": "finanzas", "K": "actividades inmobiliarias y empresariales", "L": "administración pública",
             "M": "enseñanza", "N": "salud y servicios sociales", "O": "otros servicios"}


def economy():
    """economy.json, or None while any of its blocks is missing."""
    e = load("economy.json")
    need = ("cpi", "wages", "emae", "sectors", "exports", "poverty", "icc")
    return e if e and all(k in e for k in need) else None


def bcra():
    """bcra.json (central bank series), or None while any of its blocks is missing."""
    b = load("bcra.json")
    need = ("reserves", "dollar", "purchases", "balance", "credit")
    return b if b and all(k in b for k in need) else None


def sectors_now(e):
    """[(name, year-on-year change)] for the latest month, best first."""
    rows = [(n, e["sectors"][c + "_yoy"][-1]) for c, n in SECTOR_ES.items()]
    return sorted((r for r in rows if r[1] is not None), key=lambda r: -r[1])
