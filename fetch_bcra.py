"""Central bank (BCRA) data -> bcra.json + charts_data/ar-bcra-*.csv (read by economy.html).

Three public APIs, no key needed (docs: https://www.bcra.gob.ar/apis-banco-central/):
  estadisticas/v4.0            daily series: reserves, dollar, foreign-currency purchases, credit
  estadisticascambiarias/v1.0  exchange rate of each currency
  indicadorescambiarios/v1     foreign exchange balance (balance cambiario), monthly

Each block is fetched and checked on its own. If one fails, its last good data stay in the file, the
others are still updated, and the script exits with 1 so that the failure is visible in Actions.
"""
import csv, datetime as dt, json, os, sys, time
import requests

API = "https://api.bcra.gob.ar/"
OUT, CSV_DIR, PAGE = "bcra.json", "charts_data", 1000
SINCE = "2017-01-01"
# In the v4 catalogue, 77 is also called "Reservas internacionales" but holds the daily CHANGE; 1 is the stock.
RESERVES, RETAIL, WHOLESALE, PURCHASES, CREDIT = 1, 4, 5, 78, 117
CURRENCIES = {"EUR": "euro", "BRL": "real", "CNY": "yuan"}
BALANCE_FROM = "2016-01"      # 12-month totals from December 2016
REVISED = 24                  # months of the balance read again every day, in case BCRA revises them
BALANCE = {"current": 1013, "goods": 1014, "services": 1017, "income": 1020, "transfers": 1027,
           "goods_in": 1015, "goods_out": 1016, "cash": 3030, "reserves_change": 4003}


def get(path, **params):
    for attempt in range(4):
        try:
            r = requests.get(API + path, params=params, timeout=60)
            r.raise_for_status()
            return r.json()
        except (requests.RequestException, ValueError) as e:
            if attempt == 3:
                raise RuntimeError(str(e)[:200])
            time.sleep(3 * (attempt + 1))


def daily(var):
    """{date: value} of a daily series since SINCE."""
    out, read = {}, 0
    while True:
        r = get(f"estadisticas/v4.0/Monetarias/{var}", desde=SINCE, limit=PAGE, offset=read)
        rows = r["results"][0]["detalle"] if r["results"] else []
        read += len(rows)
        for x in rows:
            out[x["fecha"][:10]] = x["valor"]
        total = r["metadata"]["resultset"]["count"]
        if read >= total or not rows:
            break
    if read != total or len(out) != total:
        raise RuntimeError(f"series {var}: {len(out)} dates read, {total} expected")
    return out


def reserves(_):
    s = daily(RESERVES)
    d = sorted(s)
    return {"dates": d, "gross": [round(s[x]) for x in d]}


def dollar(_):
    r, w = daily(RETAIL), daily(WHOLESALE)
    d = sorted(set(r) & set(w))
    q = get("estadisticascambiarias/v1.0/Cotizaciones")["results"]
    rate = {x["codigoMoneda"]: x["tipoCotizacion"] for x in q["detalle"]}
    return {"dates": d, "retail": [round(r[x], 2) for x in d], "wholesale": [round(w[x], 2) for x in d],
            "others": {"date": q["fecha"][:10], **{k: round(rate[c], 2) for c, k in CURRENCIES.items()}}}


def purchases(_):
    """Net purchases of foreign currency by the central bank, added up by month. The last month runs to `through`."""
    s, m = daily(PURCHASES), {}
    for d in sorted(s):
        m[d[:7]] = m.get(d[:7], 0) + s[d]
    return {"dates": sorted(m), "net": [round(m[k], 1) for k in sorted(m)], "through": max(s)}


def credit(_):
    """Peso loans to the private sector: average of each month (ARS millions), and the same after inflation
    (divided by the CPI in economy.json, November 2023 = 100). Only months whose CPI is already out."""
    with open("economy.json", encoding="utf-8") as f:
        c = json.load(f)["cpi"]
    cpi, m = dict(zip(c["dates"], c["general_index"])), {}
    for d, v in daily(CREDIT).items():
        m.setdefault(d[:7], []).append(v)
    d = [k for k in sorted(m) if cpi.get(k)]
    avg = {k: sum(m[k]) / len(m[k]) for k in d}
    base = avg["2023-11"] / cpi["2023-11"]
    return {"dates": d, "nominal": [round(avg[k]) for k in d], "real": [round(avg[k] / cpi[k] / base * 100, 2) for k in d]}


def months(a, b):
    y, m = map(int, a.split("-"))
    out = []
    while f"{y}-{m:02d}" <= b:
        out.append(f"{y}-{m:02d}")
        y, m = (y, m + 1) if m < 12 else (y + 1, 1)
    return out


def balance(old):
    """Foreign exchange balance, US$ millions. A month that is not out yet comes back as HTTP 200 with
    every amount at zero, so such months are left out."""
    keep = {}
    if old:
        keep = {d: {k: old[k][i] for k in BALANCE} for i, d in enumerate(old["dates"])}
    recent = set(old["dates"][-REVISED:]) if old else set()
    for p in months(BALANCE_FROM, dt.date.today().strftime("%Y-%m")):
        if p in keep and p not in recent:
            continue
        cell, stack = {}, list(get("indicadorescambiarios/v1/balance", periodo=p.replace("-", ""))["rubros"] or [])
        while stack:
            n = stack.pop()
            cell[n["codigo"]] = n["monto"]
            stack += n.get("hijos") or []
        if not any(cell.values()):
            continue
        v = {k: round(cell[c], 1) for k, c in BALANCE.items()}
        if abs(v["current"] - v["goods"] - v["services"] - v["income"] - v["transfers"]) > 1:
            raise RuntimeError(f"{p}: the parts of the current account do not add up")
        keep[p] = v
    d = sorted(keep)
    if d != months(d[0], d[-1]):
        raise RuntimeError("balance: months missing")
    out = {"dates": d}
    for k in BALANCE:
        out[k] = [keep[x][k] for x in d]
    for k in ("current", "goods", "services", "income"):
        out[k + "_12m"] = [round(sum(out[k][i - 11:i + 1])) if i >= 11 else None for i in range(len(d))]
    return out


# block -> (function, main series, allowed range, days after which the last figure is too old)
BLOCKS = {"reserves": (reserves, "gross", 5000, 200000, 21), "dollar": (dollar, "wholesale", 200, 20000, 21),
          "purchases": (purchases, "net", -20000, 20000, 60), "balance": (balance, "goods", -10000, 20000, 150),
          "credit": (credit, "real", 20, 1000, 90)}


def check(new, old, main, lo, hi, age):
    v, last = new[main][-1], new["dates"][-1]
    if v is None or not lo <= v <= hi:
        raise RuntimeError(f"latest {main} is {v}, outside {lo}..{hi}")
    if old and (last < old["dates"][-1] or len(new["dates"]) < len(old["dates"])):
        raise RuntimeError(f"series got shorter ({last} after {old['dates'][-1]})")
    if (dt.date.today() - dt.date.fromisoformat((last + "-01")[:10])).days > age:
        raise RuntimeError(f"no new data since {last}")


def main():
    try:
        with open(OUT, encoding="utf-8") as f:
            prev = json.load(f)
    except FileNotFoundError:
        prev = {}
    data, failed = {k: prev[k] for k in BLOCKS if k in prev}, []
    for name, (fn, *rule) in BLOCKS.items():
        try:
            new = fn(prev.get(name))
            check(new, prev.get(name), *rule)
            data[name] = new
            print(f"{name}: {len(new['dates'])} periods, latest {new['dates'][-1]}")
        except Exception as e:
            failed.append(name)
            print(f"::error::BCRA {name}: {type(e).__name__}: {e}")

    if data != {k: v for k, v in prev.items() if k != "updated"}:
        with open(OUT, "w", encoding="utf-8") as f:
            json.dump({"updated": dt.date.today().isoformat(), **data}, f, ensure_ascii=False, separators=(",", ":"))
            f.write("\n")
        for name, t in data.items():
            cols = [c for c in t if isinstance(t[c], list) and c != "dates"]
            with open(os.path.join(CSV_DIR, f"ar-bcra-{name}.csv"), "w", encoding="utf-8", newline="") as f:
                w = csv.writer(f, lineterminator="\n")
                w.writerow(["period"] + cols)
                w.writerows(zip(t["dates"], *(t[c] for c in cols)))
    else:
        print("No new data")
    return 1 if failed else 0


if __name__ == "__main__":
    sys.exit(main())
