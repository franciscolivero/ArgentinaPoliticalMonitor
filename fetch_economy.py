"""Economic monitor data -> economy.json + charts_data/ar-eco-*.csv (read by economy.html).

INDEC's official API (https://api.indec.gob.ar/docs): CPI, wages, EMAE (total and by sector), poverty,
goods exports by sector.
Di Tella's consumer confidence index (ICC): the open-data CSV published by datos.gob.ar.

The INDEC token is read from the INDEC_API_TOKEN environment variable (a GitHub Actions secret).
It must never be written in this repository or in the page. INDEC tokens expire after about 180 days.

Each source is fetched and checked on its own. If one fails, the last good data stay in the file, the
others are still updated, and the script exits with 1 so that the failure is visible in Actions.
"""
import csv, datetime as dt, io, json, os, sys, time
import requests

API = "https://api.indec.gob.ar/v1/"
ICC_URL = ("https://infra.datos.gob.ar/catalog/sspm/dataset/380/distribution/380.3/download/"
           "indice-confianza-consumidor-valores-mensuales.csv")
OUT, CSV_DIR, PAGE = "economy.json", "charts_data", 1000
INFORMAL_LAG = 5   # months


def get(url, **kw):
    for attempt in range(4):
        try:
            r = requests.get(url, timeout=60, **kw)
            if r.status_code in (401, 403):
                raise PermissionError(f"HTTP {r.status_code}: INDEC token missing, expired or refused")
            r.raise_for_status()
            return r
        except requests.RequestException as e:
            if attempt == 3:
                # str(e) can hold the URL but never the request headers, where the token travels
                raise RuntimeError(str(e)[:200])
            time.sleep(3 * (attempt + 1))


def indec(table, order, **filters):
    """All rows of a table. The API returns at most 1,000 per call, so page with a stable order."""
    token = os.environ.get("INDEC_API_TOKEN", "").strip()
    if not token:
        raise PermissionError("INDEC_API_TOKEN is not set")
    rows, total = [], None
    while total is None or len(rows) < total:
        r = get(API + table, params={**filters, "order": order, "limit": PAGE, "offset": len(rows)},
                headers={"Authorization": "Bearer " + token, "Prefer": "count=exact"})
        batch = r.json()
        total = int(r.headers["Content-Range"].split("/")[1])
        if not batch:
            break
        rows += batch
    if len(rows) != total:
        raise RuntimeError(f"{table}: {len(rows)} rows read, {total} expected")
    return rows


def indec_grouped(table, order, **params):
    """Rows of an aggregated query (select with .sum()). Content-Range counts the rows before
    grouping, so the end is the first page that is not full."""
    token = os.environ.get("INDEC_API_TOKEN", "").strip()
    if not token:
        raise PermissionError("INDEC_API_TOKEN is not set")
    rows = []
    while True:
        batch = get(API + table, params={**params, "order": order, "limit": PAGE, "offset": len(rows)},
                    headers={"Authorization": "Bearer " + token}).json()
        rows += batch
        if len(batch) < PAGE:
            return rows


def month(p):
    p = str(p)
    return f"{p[:4]}-{p[4:6]}"


def table(rows, key, value="valor", nd=4):
    """rows -> {"dates": [...], series: [...]}, with key(row) naming the series (None skips the row)."""
    cell = {}
    for r in rows:
        k = key(r)
        if k is None:
            continue
        spot = (month(r["periodo"]), k)
        if spot in cell:
            raise RuntimeError(f"duplicate value for {spot}")
        cell[spot] = r[value]
    dates = sorted({d for d, _ in cell})
    out = {"dates": dates}
    for k in sorted({k for _, k in cell}):
        out[k] = [None if cell.get((d, k)) is None else round(float(cell[(d, k)]), nd) for d in dates]
    return out


def cpi():
    rows = indec("ipc_nacional", "periodo,clasificador,codigo,tipo_de_indicador",
                 region="eq.Nacional", codigo="in.(0,N,R,E,B,S)")
    name = {"0": "general", "N": "core", "R": "regulated", "E": "seasonal", "B": "goods", "S": "services"}
    kind = {"Indice": "index", "v_m": "mom", "v_ia": "yoy", "v_acum": "ytd"}
    return table(rows, lambda r: f"{name[r['codigo']]}_{kind[r['tipo_de_indicador']]}")


def wages(prices):
    rows = indec("indice_salarios", "periodo,codigo,tipo_de_indicador", codigo="in.(0,100,110,120,200)")
    name = {"0": "total", "100": "registered", "110": "private", "120": "public", "200": "informal"}
    kind = {"Indice": "index", "v_m": "mom", "v_ia": "yoy"}
    t = table(rows, lambda r: f"{name[r['codigo']]}_{kind[r['tipo_de_indicador']]}"
              if r["tipo_de_indicador"] in kind else None)
    # Purchasing power: wage index / CPI, November 2023 = 100. INDEC states that the informal index
    # carries a five-month lag (it comes from moving quarterly averages of the EPH), so its value
    # published for month m is divided by the prices of month m-5 and dated m-5. Without this,
    # disinflation alone would show up as a large rise in informal wages.
    cpi_at = dict(zip(prices["dates"], prices["general_index"]))
    pos = {d: i for i, d in enumerate(t["dates"])}
    for g, lag in (("registered", 0), ("private", 0), ("public", 0), ("informal", INFORMAL_LAG)):
        ix = t[g + "_index"]
        ratio = [ix[i + lag] / cpi_at[d] if i + lag < len(ix) and ix[i + lag] and cpi_at.get(d) else None
                 for d, i in pos.items()]
        base = ratio[pos["2023-11"]]
        t[g + "_real"] = [None if r is None else round(r / base * 100, 2) for r in ratio]
    return t


def emae():
    rows = indec("estimador-mensual-de-actividad-economica-nivel-general", "periodo,tipo_de_indicador_descripcion")
    kind = {"Índice serie original": "original", "Índice serie desestacionalizada": "sa",
            "Índice serie tendencia-ciclo": "trend", "Var % interanual serie original": "yoy",
            "Var % mensual serie desestacionalizada": "mom"}
    return table(rows, lambda r: kind.get(r["tipo_de_indicador_descripcion"]))


def sectors():
    rows = indec("estimador-mensual-de-actividad-economica-sectores", "periodo,codigo,tipo_de_indicador")
    return table(rows, lambda r: f"{r['codigo']}_" + ("index" if r["tipo_de_indicador"].startswith("Índice") else "yoy"))


def poverty():
    rows = sorted(indec("pobreza_eph", "periodo", area_geografica_nom="eq.T_31_A"), key=lambda r: r["periodo"])
    out = {"dates": [f"{r['anio']}-S{r['semestre']}" for r in rows]}
    for en, es in (("poverty", "tasa_pobreza"), ("indigence", "tasa_indigencia")):
        out[en] = [r[es + "_personas"] for r in rows]
        out[en + "_households"] = [r[es + "_hogares"] for r in rows]
    return out


# Mining is not one of INDEC's headings: it is taken out of primary products (metal ores) and of
# industrial manufactures (precious metals). Lithium stays in industry, inside chemicals: the API
# does not separate it.
MINING = {"111", "310"}
# INDEC withholds the sector of part of the sales since 2018 (statistical secrecy), so earlier years
# are not comparable; in 2018 itself most fuel exports were withheld.
EXPORTS_FROM = "201901"
SECTOR = {"1": "agro", "2": "agro", "3": "industry", "4": "energy"}   # anything else: not disclosed


def exports():
    """Goods exports in millions of dollars, by month and over the last 12 months."""
    rows = indec_grouped("comercio_exterior_exportacion_bienes", "Periodo,rubro_cod,subrubro_cod",
                         select="Periodo,rubro_cod,subrubro_cod,valor_FOB.sum()", Periodo="gte." + EXPORTS_FROM)
    names = ("agro", "industry", "energy", "mining", "undisclosed")
    cell = {}
    for r in rows:
        k = "mining" if r["subrubro_cod"] in MINING else SECTOR.get(r["rubro_cod"], "undisclosed")
        cell.setdefault(month(r["Periodo"]), dict.fromkeys(names, 0.0))[k] += (r["sum"] or 0) / 1e6
    dates = sorted(cell)
    y, m = map(int, dates[0].split("-"))
    if dates != [f"{y + (m - 1 + i) // 12}-{(m - 1 + i) % 12 + 1:02d}" for i in range(len(dates))]:
        raise RuntimeError("exports: months missing")
    out = {"dates": dates}
    for k in names:
        out[k] = [round(cell[d][k], 2) for d in dates]
        out[k + "_12m"] = [round(sum(cell[d][k] for d in dates[i - 11:i + 1]), 1) if i >= 11 else None
                           for i in range(len(dates))]
    return out


def icc():
    text = get(ICC_URL).content.decode("utf-8-sig")
    rows = [r for r in csv.DictReader(io.StringIO(text)) if r["icc_nacional"]]
    cols = {"national": "icc_nacional", "personal": "desagregacion_subindices_situacion_personal",
            "macro": "desagregacion_subindices_situacion_macro",
            "durables": "desagregacion_subindices_bienes_durables_inmuebles"}
    out = {"dates": [r["indice_tiempo"][:7] for r in rows]}
    for k, c in cols.items():
        out[k] = [round(float(r[c]), 2) if r[c] else None for r in rows]
    return out


# block -> (main series, allowed range); a value outside it means the source changed, not the economy
CHECKS = {"cpi": ("general_mom", -5, 60), "wages": ("private_real", 30, 200), "emae": ("sa", 80, 250),
          "sectors": ("D_yoy", -60, 100), "poverty": ("poverty", 5, 90),
          "exports": ("agro_12m", 10000, 200000), "icc": ("national", 10, 90)}


def check(name, new, old):
    main, lo, hi = CHECKS[name]
    last = new[main][-1]
    if last is None or not lo <= last <= hi:
        raise RuntimeError(f"latest {main} is {last}, outside {lo}..{hi}")
    if old and (new["dates"][-1] < old["dates"][-1] or len(new["dates"]) < len(old["dates"])):
        raise RuntimeError(f"series got shorter ({new['dates'][-1]} after {old['dates'][-1]})")


def main():
    try:
        with open(OUT, encoding="utf-8") as f:
            prev = json.load(f)
    except FileNotFoundError:
        prev = {}
    data = {k: prev[k] for k in CHECKS if k in prev}
    failed = []
    for name, fn in (("cpi", cpi), ("wages", lambda: wages(data["cpi"])), ("emae", emae),
                     ("sectors", sectors), ("poverty", poverty), ("exports", exports), ("icc", icc)):
        try:
            new = fn()
            check(name, new, data.get(name))
            data[name] = new
            print(f"{name}: {len(new['dates'])} periods, latest {new['dates'][-1]}")
        except Exception as e:
            failed.append(name)
            print(f"::error::{name}: {type(e).__name__}: {e}")

    if data != {k: v for k, v in prev.items() if k != "updated"}:
        with open(OUT, "w", encoding="utf-8") as f:
            json.dump({"updated": dt.date.today().isoformat(), **data}, f, ensure_ascii=False, separators=(",", ":"))
            f.write("\n")
        for name, t in data.items():
            with open(os.path.join(CSV_DIR, f"ar-eco-{name}.csv"), "w", encoding="utf-8", newline="") as f:
                w = csv.writer(f, lineterminator="\n")
                w.writerow(["period"] + [c for c in t if c != "dates"])
                w.writerows(zip(t["dates"], *(t[c] for c in t if c != "dates")))
    else:
        print("No new data")
    return 1 if failed else 0


if __name__ == "__main__":
    sys.exit(main())
